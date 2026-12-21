import { beforeEach, describe, expect, it, vi } from "vitest"

const { fetchMedusaJson, retrieveExpandedCart, recoverPoisonedCart } = vi.hoisted(() => ({
    fetchMedusaJson: vi.fn(),
    retrieveExpandedCart: vi.fn(),
    recoverPoisonedCart: vi.fn()
}))

vi.mock("../../../../server/utils/medusa-proxy", () => ({
    fetchMedusaJson,
    toUpstreamError: (error: unknown) => error
}))
vi.mock("../../../../server/utils/cart", () => ({
    assertCartOwnership: (_event: unknown, id: string) => id,
    CART_ITEM_NOT_FOUND_MESSAGE: "api.cart.itemNotFound",
    isPoisonedPaymentSessionError: (error: unknown) => error instanceof Error && error.message === "payment session",
    retrieveExpandedCart,
    recoverPoisonedCart,
    syncCartContext: (_event: unknown, cart: unknown) => cart
}))

describe("cart line-item quantity update", () => {
    beforeEach(() => {
        vi.stubGlobal("defineEventHandler", <T>(handler: T) => handler)
        vi.stubGlobal("getRouterParam", (_event: unknown, name: string) => name === "cartId" ? "cart_1" : "cali_1")
        vi.stubGlobal("getCookie", () => null)
        vi.stubGlobal("createError", (data: { statusCode: number; statusMessage: string }) => Object.assign(new Error(data.statusMessage), data))
        vi.stubGlobal("readBody", async () => ({ variant_id: "variant_1", quantity: 4 }))
        retrieveExpandedCart.mockResolvedValue({ id: "cart_1" })
    })

    it("updates the existing line directly without deleting it", async () => {
        const handler = (await import("../../../../server/api/cart/line-items/[cartId]/[lineItemId]")).default
        await handler({} as never)

        expect(fetchMedusaJson).toHaveBeenCalledTimes(1)
        expect(fetchMedusaJson).toHaveBeenCalledWith({}, "/store/carts/cart_1/line-items/cali_1", {
            method: "POST", body: JSON.stringify({ quantity: 4 })
        })
    })

    it("propagates rejected quantities without issuing a destructive request", async () => {
        const failure = new Error("Insufficient inventory")
        fetchMedusaJson.mockRejectedValueOnce(failure)
        const handler = (await import("../../../../server/api/cart/line-items/[cartId]/[lineItemId]")).default
        await expect(handler({} as never)).rejects.toBe(failure)
        expect(fetchMedusaJson).toHaveBeenCalledTimes(1)
        expect(retrieveExpandedCart).not.toHaveBeenCalled()
    })

    it("recovers using the cart's actual variant even if the request supplies another", async () => {
        vi.stubGlobal("readBody", async () => ({ variant_id: "variant_other", quantity: 4 }))
        fetchMedusaJson.mockRejectedValueOnce(new Error("payment session"))
        const currentCart = { id: "cart_1", items: [
            { id: "cali_1", variant_id: "variant_actual", quantity: 2 },
            { id: "cali_2", variant_id: "variant_2", quantity: 1 }
        ] }
        retrieveExpandedCart.mockResolvedValueOnce(currentCart)
        recoverPoisonedCart.mockResolvedValueOnce({ success: true, cart: currentCart })

        const handler = (await import("../../../../server/api/cart/line-items/[cartId]/[lineItemId]")).default
        await handler({} as never)

        expect(recoverPoisonedCart).toHaveBeenCalledWith(expect.objectContaining({
            nextItems: [
                { id: "cali_1", variant_id: "variant_actual", quantity: 4 },
                { id: "cali_2", variant_id: "variant_2", quantity: 1 }
            ]
        }))
    })

    it("does not create a replacement item when the line is missing during recovery", async () => {
        fetchMedusaJson.mockRejectedValueOnce(new Error("payment session"))
        retrieveExpandedCart.mockResolvedValueOnce({ id: "cart_1", items: [] })
        const handler = (await import("../../../../server/api/cart/line-items/[cartId]/[lineItemId]")).default

        await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 404 })
        expect(recoverPoisonedCart).not.toHaveBeenCalled()
    })

    it("refuses a line item id that is not a Medusa id, so it cannot change the Medusa path", async () => {
        vi.stubGlobal("getRouterParam", (_event: unknown, name: string) => name === "cartId" ? "cart_1" : "%2e%2e")
        const handler = (await import("../../../../server/api/cart/line-items/[cartId]/[lineItemId]")).default

        await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 400, statusMessage: "api.cart.itemNotFound" })
        expect(fetchMedusaJson).not.toHaveBeenCalled()
    })
})
