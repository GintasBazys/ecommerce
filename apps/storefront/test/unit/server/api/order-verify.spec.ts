import { beforeEach, describe, expect, it, vi } from "vitest"

import { stubRouteGlobals, turnstileFailure } from "../../../utils/server-route"

const { requireTurnstile, fetchStoreOrder, grantOrderAccess } = vi.hoisted(() => ({
    requireTurnstile: vi.fn(),
    fetchStoreOrder: vi.fn(),
    grantOrderAccess: vi.fn()
}))

vi.mock("../../../../server/utils/turnstile", () => ({ requireTurnstile }))
vi.mock("../../../../server/utils/order-access", () => ({ grantOrderAccess }))
vi.mock("../../../../server/utils/orders", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../../../../server/utils/orders")>()),
    fetchStoreOrder
}))

async function loadHandler(body: unknown) {
    stubRouteGlobals(body)
    return (await import("../../../../server/api/orders/[id]/verify.post")).default
}

const event = { context: { params: { id: "order_01ABC" } } } as never

describe("POST /api/orders/:id/verify", () => {
    beforeEach(() => {
        vi.clearAllMocks()
        requireTurnstile.mockResolvedValue(undefined)
        fetchStoreOrder.mockResolvedValue({ id: "order_01ABC", email: "Shopper@Example.com" })
    })

    it("looks nothing up when the Turnstile check fails", async () => {
        requireTurnstile.mockRejectedValue(turnstileFailure())
        const handler = await loadHandler({ email: "shopper@example.com", turnstileToken: "bad" })

        await expect(handler(event)).rejects.toMatchObject({ statusCode: 400 })
        expect(fetchStoreOrder).not.toHaveBeenCalled()
        expect(grantOrderAccess).not.toHaveBeenCalled()
    })

    it("grants access when the email matches the order, ignoring case", async () => {
        const handler = await loadHandler({ email: "shopper@example.com", turnstileToken: "token" })

        await expect(handler(event)).resolves.toEqual({ success: true })
        expect(requireTurnstile).toHaveBeenCalledWith(event, "token", "order_access")
        expect(grantOrderAccess).toHaveBeenCalledWith(event, "order_01ABC")
    })

    it("refuses a different email without granting access", async () => {
        const handler = await loadHandler({ email: "someone@example.com", turnstileToken: "token" })

        await expect(handler(event)).rejects.toMatchObject({ statusCode: 403 })
        expect(grantOrderAccess).not.toHaveBeenCalled()
    })

    it("answers a missing order the same way as a wrong email", async () => {
        fetchStoreOrder.mockRejectedValue(new Error("not found"))
        const handler = await loadHandler({ email: "shopper@example.com", turnstileToken: "token" })

        await expect(handler(event)).rejects.toMatchObject({ statusCode: 403 })
    })
})
