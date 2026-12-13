import { beforeEach, describe, expect, it, vi } from "vitest"

import { stubRouteGlobals, turnstileFailure } from "../../../utils/server-route"

const { requireTurnstile, fetchMedusaResponse } = vi.hoisted(() => ({
    requireTurnstile: vi.fn(),
    fetchMedusaResponse: vi.fn()
}))

vi.mock("../../../../server/utils/turnstile", () => ({ requireTurnstile }))
vi.mock("../../../../server/utils/medusa-proxy", () => ({
    assertMedusaResponse: async (response: Response) => response,
    fetchMedusaResponse,
    safeJson: async (response: Response) => response.json().catch(() => null),
    toUpstreamError: (error: unknown) => error
}))

const body = { token: "reset-token", email: "shopper@example.com", password: "Str0ng-password!", turnstileToken: "token" }

async function loadHandler(input: unknown) {
    stubRouteGlobals(input)
    return (await import("../../../../server/api/account/reset-password")).default
}

describe("POST /api/account/reset-password", () => {
    beforeEach(() => {
        vi.clearAllMocks()
        requireTurnstile.mockResolvedValue(undefined)
        fetchMedusaResponse.mockResolvedValue(Response.json({ success: true }))
    })

    it("asks Medusa for nothing when the Turnstile check fails", async () => {
        requireTurnstile.mockRejectedValue(turnstileFailure())
        const handler = await loadHandler({ ...body, turnstileToken: "bad" })

        await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 400 })
        expect(fetchMedusaResponse).not.toHaveBeenCalled()
    })

    it("verifies the token for the password update, then sets the new password", async () => {
        const handler = await loadHandler(body)
        const event = {} as never

        await expect(handler(event)).resolves.toMatchObject({ success: true })
        expect(requireTurnstile).toHaveBeenCalledWith(event, "token", "password_update")
        expect(fetchMedusaResponse).toHaveBeenCalledWith(event, "/auth/customer/emailpass/update", expect.objectContaining({ method: "POST" }))
    })

    it("rejects a weak password before spending a Turnstile check", async () => {
        const handler = await loadHandler({ ...body, password: "short" })

        await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 400 })
        expect(requireTurnstile).not.toHaveBeenCalled()
    })
})
