import { beforeEach, describe, expect, it, vi } from "vitest"

const { assertMedusaResponse, fetchMedusaJson, fetchMedusaResponse, getRequestLocale } = vi.hoisted(() => ({
    assertMedusaResponse: vi.fn(async (response: Response) => {
        if (!response.ok) {
            throw Object.assign(new Error("Medusa request failed"), { statusCode: response.status })
        }
        return response
    }),
    fetchMedusaJson: vi.fn(),
    fetchMedusaResponse: vi.fn(),
    getRequestLocale: vi.fn((): string | null => null)
}))

vi.mock("../../../../server/utils/medusa-proxy", () => ({
    fetchMedusaJson,
    fetchMedusaResponse,
    assertMedusaResponse,
    safeJson: (response: Response) => response.json(),
    forwardSetCookies: vi.fn(),
    getIncomingCookie: () => "",
    getRequestLocale,
    getSetCookieHeaders: () => ["connect.sid=abc; Path=/"],
    mergeCookieHeader: () => "connect.sid=abc",
    toUpstreamError: (error: unknown) => error
}))
vi.mock("../../../../server/utils/turnstile", () => ({ requireTurnstile: vi.fn() }))
vi.mock("../../../../server/utils/posthog", () => ({ canTrackServerAnalytics: () => false, useServerPostHog: () => null }))

const body = { email: "new@example.com", password: "Long-enough-pass1", first_name: "Ada", last_name: "Lovelace", turnstileToken: "t" }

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

        fetchMedusaJson.mockResolvedValue({ customer: { id: "cus_1" } })
    })

    // Answers the identity registration with `registerResponse`, the password login with `loginResponse`,
    // and every other Medusa call with 200.
    function mockMedusa(registerResponse: () => Response, loginResponse = () => json(200, { token: "login-token" })) {
        fetchMedusaResponse.mockImplementation(async (_event: unknown, path: string) => {
            if (path === "/auth/customer/emailpass/register") {return registerResponse()}
            if (path === "/auth/customer/emailpass") {return loginResponse()}
            return json(200, {})
        })
    }

    it("registers the identity first and creates the customer with its token", async () => {
        mockMedusa(() => json(200, { token: "registration-token" }))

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

    it("keeps the shopper's locale on the new customer for their emails", async () => {
        mockMedusa(() => json(200, { token: "registration-token" }))
        getRequestLocale.mockReturnValueOnce("lt-LT")

        await register()

        const createCall = fetchMedusaJson.mock.calls.find((call) => call[1] === "/store/customers")
        expect(JSON.parse(createCall?.[2].body)).toMatchObject({ metadata: { locale: "lt-LT" } })
    })

    it("uses a login token when the email already has a password identity", async () => {
        mockMedusa(() => json(401, { message: "Identity with email already exists" }))

        await expect(register()).resolves.toMatchObject({ success: true })

        const createCall = fetchMedusaJson.mock.calls.find((call) => call[1] === "/store/customers")
        expect(createCall?.[2].headers).toEqual({ Authorization: "Bearer login-token" })
        // The expected 401 is not turned into (and logged as) a Medusa failure.
        expect(assertMedusaResponse.mock.calls.some(([response]) => response.status === 401)).toBe(false)
    })

    it("reports the email as taken when the existing identity has another password", async () => {
        mockMedusa(
            () => json(401, { message: "Identity with email already exists" }),
            () => json(401, { message: "Invalid email or password" })
        )

        await expect(register()).rejects.toMatchObject({ statusCode: 409, data: { code: "email_taken" } })
        // Neither expected 401 is turned into (and logged as) a Medusa failure.
        expect(assertMedusaResponse.mock.calls.some(([response]) => response.status === 401)).toBe(false)
        expect(fetchMedusaJson.mock.calls.some((call) => call[1] === "/store/customers")).toBe(false)
    })

    it("reports the email as taken when the identity already has a customer", async () => {
        const payload = Buffer.from(JSON.stringify({ actor_id: "cus_existing", actor_type: "customer" })).toString("base64url")
        mockMedusa(
            () => json(401, { message: "Identity with email already exists" }),
            () => json(200, { token: `header.${payload}.signature` })
        )

        await expect(register()).rejects.toMatchObject({ statusCode: 409, data: { code: "email_taken" } })
        expect(fetchMedusaJson.mock.calls.some((call) => call[1] === "/store/customers")).toBe(false)
    })

    it("reports the email as taken when a customer with an account already uses it", async () => {
        mockMedusa(() => json(200, { token: "registration-token" }))
        fetchMedusaJson.mockImplementation(async (_event: unknown, path: string) => {
            if (path === "/store/customers") {
                throw Object.assign(new Error("Medusa request failed"), { statusCode: 422 })
            }
            return { customer: { id: "cus_1" } }
        })

        await expect(register()).rejects.toMatchObject({ statusCode: 409, data: { code: "email_taken" } })
        expect(fetchMedusaResponse.mock.calls.some((call) => call[1] === "/auth/session")).toBe(false)
    })

    it("rejects a weak password before calling Medusa", async () => {
        vi.stubGlobal("readBody", async () => ({ ...body, password: "alllowercase1!" }))

        await expect(register()).rejects.toMatchObject({ statusCode: 400, message: "api.password.uppercase" })
        expect(fetchMedusaResponse).not.toHaveBeenCalled()
    })
})
