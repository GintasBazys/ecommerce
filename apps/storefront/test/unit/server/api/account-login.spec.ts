import { beforeEach, describe, expect, it, vi } from "vitest"

const { fetchMedusaJson, fetchMedusaResponse } = vi.hoisted(() => ({
    fetchMedusaJson: vi.fn(),
    fetchMedusaResponse: vi.fn()
}))

vi.mock("../../../../server/utils/medusa-proxy", () => ({
    fetchMedusaJson,
    fetchMedusaResponse,
    assertMedusaResponse: async (response: Response) => response,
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
        fetchMedusaResponse.mockResolvedValue(new Response("{}", { status: 200 }))
    })

    it("starts a session for a login linked to a customer", async () => {
        fetchMedusaJson.mockImplementation(async (_event: unknown, path: string) =>
            path === "/auth/customer/emailpass" ? { token: token({ actor_id: "cus_1" }) } : { customer: { id: "cus_1" } }
        )

        await expect(login()).resolves.toEqual({ success: true, customer: { id: "cus_1" } })
    })

    it("asks for a password reset when the login has no customer", async () => {
        fetchMedusaJson.mockResolvedValue({ token: token({ actor_id: "" }) })

        await expect(login()).rejects.toMatchObject({ statusCode: 403, data: { code: "password_setup_required" } })
        expect(fetchMedusaResponse).not.toHaveBeenCalled()
    })
})
