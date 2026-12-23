import { appendHeader, createApp, createError, createRouter, defineEventHandler, deleteCookie, getCookie, getHeader, getRequestURL, readBody, setCookie, toWebHandler } from "h3"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { fetchMedusaJson, fetchMedusaResponse } = vi.hoisted(() => ({ fetchMedusaJson: vi.fn(), fetchMedusaResponse: vi.fn() }))

vi.mock("../../../../server/utils/medusa-proxy", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    fetchMedusaJson,
    fetchMedusaResponse
}))

const ORIGIN = "https://shop.test"
const JSON_TYPE = "application/json"
const FORM_TYPE = "application/x-www-form-urlencoded"

// Runs the real routes on h3, so cookies and body parsing behave as they do in production.
async function createShop() {
    vi.stubGlobal("defineEventHandler", defineEventHandler)
    vi.stubGlobal("createError", createError)
    vi.stubGlobal("readBody", readBody)
    vi.stubGlobal("getCookie", getCookie)
    vi.stubGlobal("setCookie", setCookie)
    vi.stubGlobal("deleteCookie", deleteCookie)
    vi.stubGlobal("getHeader", getHeader)
    vi.stubGlobal("appendHeader", appendHeader)
    vi.stubGlobal("getRequestURL", getRequestURL)

    const router = createRouter()
        .post("/api/social/google", (await import("../../../../server/api/social/google.post")).default)
        .post("/api/social/facebook", (await import("../../../../server/api/social/facebook.post")).default)
        .post("/api/social/session", (await import("../../../../server/api/social/session.post")).default)
    const handle = toWebHandler(createApp().use(router))

    return (path: string, options: { body?: string; type?: string; cookie?: string } = {}) =>
        handle(
            new Request(`${ORIGIN}${path}`, {
                method: "POST",
                body: options.body ?? "{}",
                headers: { "content-type": options.type ?? JSON_TYPE, "x-forwarded-proto": "https", cookie: options.cookie ?? "" }
            })
        )
}

describe("social sign-in session", () => {
    let post: Awaited<ReturnType<typeof createShop>>

    beforeEach(async () => {
        vi.clearAllMocks()
        post = await createShop()
        fetchMedusaResponse.mockResolvedValue(new Response("{}", { headers: { "set-cookie": "connect.sid=session_1; Path=/; HttpOnly" } }))
        fetchMedusaJson.mockResolvedValue({ customer: { id: "cus_1" } })
    })

    it.each(["google", "facebook"])("signs in the browser that started with %s, once", async (provider) => {
        fetchMedusaJson.mockResolvedValueOnce({ location: `https://${provider}.test/oauth?client_id=c&state=state_1` })
        const started = await post(`/api/social/${provider}`)
        expect(fetchMedusaJson).toHaveBeenCalledWith(expect.anything(), `/auth/customer/${provider}`, { method: "POST" })

        const setCookieHeader = started.headers.get("set-cookie") ?? ""

        expect(setCookieHeader).toMatch(/^social_auth_state=state_1;/)
        expect(setCookieHeader).toContain("HttpOnly")
        expect(setCookieHeader).toContain("Secure")
        expect(setCookieHeader).toContain("SameSite=Lax")

        const session = await post("/api/social/session", {
            body: JSON.stringify({ token: "jwt", state: "state_1" }),
            cookie: setCookieHeader.split(";")[0]
        })

        expect(session.status).toBe(200)
        expect(await session.json()).toEqual({ success: true, customer: { id: "cus_1" } })
        expect(session.headers.getSetCookie()).toEqual([
            expect.stringMatching(/^social_auth_state=;.*Max-Age=0/),
            "connect.sid=session_1; Path=/; HttpOnly"
        ])
    })

    it.each([
        ["no cookie", { body: JSON.stringify({ token: "jwt", state: "state_1" }) }],
        ["another browser's state", { body: JSON.stringify({ token: "jwt", state: "state_1" }), cookie: "social_auth_state=state_2" }],
        ["no state", { body: JSON.stringify({ token: "jwt" }), cookie: "social_auth_state=state_1" }],
        ["an empty state and cookie", { body: JSON.stringify({ token: "jwt", state: "" }), cookie: "social_auth_state=" }],
        ["a form posted by another site", { body: "token=jwt&state=state_1", type: FORM_TYPE }]
    ])("refuses a token with %s", async (_, request) => {
        const response = await post("/api/social/session", request)

        expect(response.status).toBe(400)
        expect((await response.json()).data).toEqual({ customerMessage: "api.social.sessionExpired" })
        expect(fetchMedusaResponse).not.toHaveBeenCalled()
        // The sign-in the shopper may have in progress is not cancelled.
        expect(response.headers.get("set-cookie")).toBeNull()
    })

    it.each([[{}], [{ location: "https://google.test/oauth" }]])("fails without a cookie when Medusa answers %j, which has no state", async (payload) => {
        vi.spyOn(console, "error").mockImplementation(() => {})
        fetchMedusaJson.mockResolvedValueOnce(payload)

        const response = await post("/api/social/google")

        expect(response.status).toBe(502)
        expect(response.headers.get("set-cookie")).toBeNull()
    })
})
