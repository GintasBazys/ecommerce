import { beforeEach, describe, expect, it, vi } from "vitest"

const { verifyTurnstileToken, fetchMedusaResponse, assertMedusaResponse } = vi.hoisted(() => ({
    verifyTurnstileToken: vi.fn(),
    fetchMedusaResponse: vi.fn(),
    assertMedusaResponse: vi.fn()
}))

vi.mock("../../../../server/utils/turnstile", () => ({ verifyTurnstileToken }))
vi.mock("../../../../server/utils/medusa-proxy", () => ({ fetchMedusaResponse, assertMedusaResponse }))

function createError(input: { statusCode: number; statusMessage: string }) {
    return Object.assign(new Error(input.statusMessage), input)
}

async function loadHandler(body: unknown) {
    vi.stubGlobal("createError", createError)
    vi.stubGlobal("defineEventHandler", <T>(value: T) => value)
    vi.stubGlobal("readBody", async () => body)
    vi.stubGlobal("getCookie", () => undefined)
    return (await import("../../../../server/api/restock-requests.post")).default
}

describe("POST /api/restock-requests", () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it("requires a Turnstile token before contacting Cloudflare or Medusa", async () => {
        const handler = await loadHandler({ email: "shopper@example.com", variant_id: "variant_1" })

        await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 400, statusMessage: "Security verification is required" })
        expect(verifyTurnstileToken).not.toHaveBeenCalled()
        expect(fetchMedusaResponse).not.toHaveBeenCalled()
    })

    it("verifies the token for the restock action and forwards only the email and variant", async () => {
        const handler = await loadHandler({ email: "shopper@example.com", variant_id: "variant_1", turnstileToken: "token" })
        const event = {} as never

        await expect(handler(event)).resolves.toEqual({ success: true })
        expect(verifyTurnstileToken).toHaveBeenCalledWith(event, "token", new Set(["restock", "test"]))
        expect(fetchMedusaResponse).toHaveBeenCalledWith(event, "/store/restock-requests", {
            method: "POST",
            headers: undefined,
            body: JSON.stringify({ email: "shopper@example.com", variant_id: "variant_1" })
        })
    })
})
