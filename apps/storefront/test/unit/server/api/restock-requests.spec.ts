import { beforeEach, describe, expect, it, vi } from "vitest"

import { stubRouteGlobals, turnstileFailure } from "../../../utils/server-route"

const { requireTurnstile, fetchMedusaResponse, assertMedusaResponse } = vi.hoisted(() => ({
    requireTurnstile: vi.fn(),
    fetchMedusaResponse: vi.fn(),
    assertMedusaResponse: vi.fn()
}))

vi.mock("../../../../server/utils/turnstile", () => ({ requireTurnstile }))
vi.mock("../../../../server/utils/medusa-proxy", () => ({ fetchMedusaResponse, assertMedusaResponse }))

async function loadHandler(body: unknown) {
    stubRouteGlobals(body)
    return (await import("../../../../server/api/restock-requests.post")).default
}

describe("POST /api/restock-requests", () => {
    beforeEach(() => {
        vi.clearAllMocks()
        requireTurnstile.mockResolvedValue(undefined)
    })

    it("contacts Medusa only after the Turnstile check passes", async () => {
        requireTurnstile.mockRejectedValue(turnstileFailure())
        const handler = await loadHandler({ email: "shopper@example.com", variant_id: "variant_1", turnstileToken: "bad" })

        await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 400 })
        expect(fetchMedusaResponse).not.toHaveBeenCalled()
    })

    it("verifies the token for the restock action and forwards only the email and variant", async () => {
        const handler = await loadHandler({ email: "shopper@example.com", variant_id: "variant_1", turnstileToken: "token" })
        const event = {} as never

        await expect(handler(event)).resolves.toEqual({ success: true })
        expect(requireTurnstile).toHaveBeenCalledWith(event, "token", "restock")
        expect(fetchMedusaResponse).toHaveBeenCalledWith(event, "/store/restock-requests", {
            method: "POST",
            body: JSON.stringify({ email: "shopper@example.com", variant_id: "variant_1" })
        })
    })
})
