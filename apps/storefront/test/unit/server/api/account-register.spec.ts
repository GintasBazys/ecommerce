import { beforeEach, describe, expect, it, vi } from "vitest"

const { fetchMedusaJson, fetchMedusaResponse } = vi.hoisted(() => ({
    fetchMedusaJson: vi.fn(),
    fetchMedusaResponse: vi.fn()
}))

vi.mock("../../../../server/utils/medusa-proxy", () => ({
    fetchMedusaJson,
    fetchMedusaResponse,
    assertMedusaResponse: async (response: Response, message: string) => {
        if (!response.ok) {
            throw Object.assign(new Error(message), { statusCode: response.status })
        }
        return response
    },
    safeJson: (response: Response) => response.json(),
    forwardSetCookies: vi.fn(),
    getIncomingCookie: () => "",
    getSetCookieHeaders: () => ["connect.sid=abc; Path=/"],
    mergeCookieHeader: () => "connect.sid=abc",
    toUpstreamError: (error: unknown) => error
}))
vi.mock("../../../../server/utils/turnstile", () => ({ requireTurnstile: vi.fn() }))
vi.mock("../../../../server/utils/posthog", () => ({ canTrackServerAnalytics: () => false, useServerPostHog: () => null }))

const body = { email: "new@example.com", password: "long-enough-password", first_name: "Ada", last_name: "Lovelace", turnstileToken: "t" }

function json(status: number, payload: unknown): Response {
    return new Response(JSON.stringify(payload), { status, headers: { "content-type": "application/json" } })
}

async function register() {
    const handler = (await import("../../../../server/api/account/register")).default
    return handler({} as never)
}

describe("account registration", () => {
    beforeEach(() => {
        vi.clearAllMocks()
        vi.stubGlobal("defineEventHandler", <T>(handler: T) => handler)
        vi.stubGlobal("createError", (data: { statusCode: number; statusMessage: string }) => Object.assign(new Error(data.statusMessage), data))
        vi.stubGlobal("readBody", async () => body)
        vi.stubGlobal("getHeader", () => undefined)

        fetchMedusaJson.mockImplementation(async (_event: unknown, path: string) => {
            if (path === "/auth/customer/emailpass") {return { token: "login-token" }}
            if (path === "/store/customers/me") {return { customer: { id: "cus_1" } }}
            return { customer: { id: "cus_1" } }
        })
    })

    it("registers the identity first and creates the customer with its token", async () => {
        fetchMedusaResponse.mockImplementation(async (_event: unknown, path: string) =>
            path === "/auth/customer/emailpass/register" ? json(200, { token: "registration-token" }) : json(200, {})
        )

        await expect(register()).resolves.toEqual({ success: true, customer: { id: "cus_1" } })

        const paths = [...fetchMedusaResponse.mock.calls, ...fetchMedusaJson.mock.calls].map((call) => call[1])
        expect(paths[0]).toBe("/auth/customer/emailpass/register")
        const createCall = fetchMedusaJson.mock.calls.find((call) => call[1] === "/store/customers")
        expect(createCall?.[2]).toMatchObject({ method: "POST", headers: { Authorization: "Bearer registration-token" } })
        // The password goes only to the auth provider, never into the customer record.
        expect(JSON.parse(createCall?.[2].body)).toEqual({ email: body.email, first_name: "Ada", last_name: "Lovelace" })
        const sessionCall = fetchMedusaResponse.mock.calls.find((call) => call[1] === "/auth/session")
        expect(sessionCall?.[2].headers).toEqual({ Authorization: "Bearer login-token" })
    })

    it("uses a login token when the email already has a password identity", async () => {
        fetchMedusaResponse.mockImplementation(async (_event: unknown, path: string) =>
            path === "/auth/customer/emailpass/register" ? json(401, { message: "Identity with email already exists" }) : json(200, {})
        )

        await expect(register()).resolves.toMatchObject({ success: true })

        const createCall = fetchMedusaJson.mock.calls.find((call) => call[1] === "/store/customers")
        expect(createCall?.[2].headers).toEqual({ Authorization: "Bearer login-token" })
    })

    it("fails without creating a customer when the existing identity has another password", async () => {
        fetchMedusaResponse.mockResolvedValue(json(401, { message: "Identity with email already exists" }))
        fetchMedusaJson.mockRejectedValueOnce(Object.assign(new Error("Invalid email or password"), { statusCode: 401 }))

        await expect(register()).rejects.toMatchObject({ statusCode: 401, message: "Registration failed" })
        expect(fetchMedusaJson.mock.calls.some((call) => call[1] === "/store/customers")).toBe(false)
    })
})
