import { beforeEach, describe, expect, it, vi } from "vitest"

const { assertMedusaResponse, fetchMedusaJson, fetchMedusaResponse } = vi.hoisted(() => ({
    assertMedusaResponse: vi.fn(async (response: Response) => {
        if (!response.ok) {
            throw Object.assign(new Error("Medusa request failed"), { statusCode: response.status })
        }
        return response
    }),
    fetchMedusaJson: vi.fn(),
    fetchMedusaResponse: vi.fn()
}))

vi.mock("../../../../server/utils/medusa-proxy", () => ({
    fetchMedusaJson,
    fetchMedusaResponse,
    assertMedusaResponse,
    safeJson: (response: Response) => response.json(),
    forwardSetCookies: vi.fn(),
    getIncomingCookie: () => "",
    getSetCookieHeaders: () => [],
    mergeCookieHeader: () => "",
    toUpstreamError: (error: unknown) => error
}))
vi.mock("../../../../server/utils/turnstile", () => ({ requireTurnstile: vi.fn() }))
vi.mock("../../../../server/utils/posthog", () => ({ canTrackServerAnalytics: () => false, useServerPostHog: () => null }))

function token(payload: Record<string, unknown>): string {
    return `header.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.signature`
}

function json(status: number, payload: unknown): Response {
    return new Response(JSON.stringify(payload), { status, headers: { "content-type": "application/json" } })
}

// Answers the password login with `loginResponse` and every other Medusa call with 200.
function mockMedusa(loginResponse: () => Response, sessionStatus = 200) {
    fetchMedusaResponse.mockImplementation(async (_event: unknown, path: string) => {
        if (path === "/auth/customer/emailpass") {return loginResponse()}
        return json(sessionStatus, {})
    })
}

async function login() {
    const handler = (await import("../../../../server/api/account/login")).default
    return handler({} as never)
}

describe("account login", () => {
    beforeEach(() => {
        vi.clearAllMocks()
        vi.stubGlobal("defineEventHandler", <T>(handler: T) => handler)
        vi.stubGlobal("createError", (data: { statusCode: number; statusMessage: string }) => Object.assign(new Error(data.statusMessage), data))
        vi.stubGlobal("readBody", async () => ({ email: "ada@example.com", password: "Secret-pass1", turnstileToken: "t" }))
        vi.stubGlobal("getHeader", () => undefined)
        fetchMedusaJson.mockResolvedValue({ customer: { id: "cus_1" } })
    })

    it("starts a session for a login linked to a customer", async () => {
        const authToken = token({ actor_id: "cus_1" })
        mockMedusa(() => json(200, { token: authToken }))

        await expect(login()).resolves.toEqual({ success: true, customer: { id: "cus_1" } })

        const sessionCall = fetchMedusaResponse.mock.calls.find((call) => call[1] === "/auth/session")
        expect(sessionCall?.[2].headers).toEqual({ Authorization: `Bearer ${authToken}` })
    })

    it("shows invalid-credentials copy for a wrong password without treating it as a Medusa failure", async () => {
        mockMedusa(() => json(401, { message: "Invalid email or password" }))

        await expect(login()).rejects.toMatchObject({ statusCode: 401, data: { code: "invalid_credentials" } })
        // assertMedusaResponse builds (and logs) a Medusa error; an expected wrong password must not reach it.
        expect(assertMedusaResponse.mock.calls.some(([response]) => response.status === 401)).toBe(false)
        expect(fetchMedusaResponse.mock.calls.some((call) => call[1] === "/auth/session")).toBe(false)
    })

    it("does not blame the password when starting the session fails", async () => {
        mockMedusa(() => json(200, { token: token({ actor_id: "cus_1" }) }), 401)

        await expect(login()).rejects.toMatchObject({ statusCode: 401, message: "Medusa request failed" })
    })

    it("asks for a password reset when the login has no customer", async () => {
        mockMedusa(() => json(200, { token: token({ actor_id: "" }) }))

        await expect(login()).rejects.toMatchObject({ statusCode: 403, data: { code: "password_setup_required" } })
        expect(fetchMedusaResponse.mock.calls.some((call) => call[1] === "/auth/session")).toBe(false)
    })
})
