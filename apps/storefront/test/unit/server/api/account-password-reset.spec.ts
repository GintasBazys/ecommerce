import { beforeEach, describe, expect, it, vi } from "vitest"

import { stubRouteGlobals, turnstileFailure } from "../../../utils/server-route"

const { requireTurnstile, fetchMedusaResponse } = vi.hoisted(() => ({
    requireTurnstile: vi.fn(),
    fetchMedusaResponse: vi.fn()
}))

vi.mock("../../../../server/utils/turnstile", () => ({ requireTurnstile }))
vi.mock("../../../../server/utils/medusa-proxy", () => ({ fetchMedusaResponse }))

async function loadHandler(body: unknown) {
    stubRouteGlobals(body)
    return (await import("../../../../server/api/account/password-reset")).default
}

describe("POST /api/account/password-reset", () => {
    beforeEach(() => {
        vi.clearAllMocks()
        requireTurnstile.mockResolvedValue(undefined)
        fetchMedusaResponse.mockResolvedValue(new Response(null, { status: 201 }))
    })

    it("asks Medusa for nothing when the Turnstile check fails", async () => {
        requireTurnstile.mockRejectedValue(turnstileFailure())
        const handler = await loadHandler({ email: "shopper@example.com", turnstileToken: "bad" })

        await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 400 })
        expect(fetchMedusaResponse).not.toHaveBeenCalled()
    })

    it("verifies the token, then requests the reset email", async () => {
        const handler = await loadHandler({ email: "shopper@example.com", turnstileToken: "token" })
        const event = {} as never

        await expect(handler(event)).resolves.toMatchObject({ statusCode: 200 })
        expect(requireTurnstile).toHaveBeenCalledWith(event, "token", "password_reset")
        expect(fetchMedusaResponse).toHaveBeenCalledWith(event, "/auth/customer/emailpass/reset-password", {
            method: "POST",
            includePublishableKey: false,
            body: JSON.stringify({ identifier: "shopper@example.com" })
        })
    })

    it("answers the same way when Medusa rejects the request, so accounts can't be probed", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {})
        fetchMedusaResponse.mockResolvedValue(new Response(null, { status: 404 }))
        const handler = await loadHandler({ email: "nobody@example.com", turnstileToken: "token" })

        await expect(handler({} as never)).resolves.toMatchObject({ statusCode: 200 })
    })
})
