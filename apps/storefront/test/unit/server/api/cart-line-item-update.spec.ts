import { beforeEach, describe, expect, it, vi } from "vitest"

import { createMedusaError } from "../../../../server/utils/medusa-proxy"

const { createCartWithItems, fetchMedusaJson, readChangedCart, retrieveExpandedCart } = vi.hoisted(() => ({
    createCartWithItems: vi.fn(),
    fetchMedusaJson: vi.fn(),
    readChangedCart: vi.fn(),
    retrieveExpandedCart: vi.fn()
}))

vi.mock("../../../../server/utils/medusa-proxy", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../../../../server/utils/medusa-proxy")>()),
    fetchMedusaJson,
    toUpstreamError: (error: unknown) => error
}))
vi.mock("../../../../server/utils/cart", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../../../../server/utils/cart")>()),
    createCartWithItems,
    getCartCookieOptions: () => ({ path: "/" }),
    readChangedCart,
    retrieveExpandedCart
}))

const setCookie = vi.fn()
const PAYMENT_SESSION_ERROR = { upstreamMessage: "Could not delete all payment sessions" }

describe("cart line-item quantity update", () => {
    beforeEach(() => {
        vi.clearAllMocks()
        vi.stubGlobal("setCookie", setCookie)
        vi.stubGlobal("defineEventHandler", <T>(handler: T) => handler)
        vi.stubGlobal("getRouterParam", (_event: unknown, name: string) => name === "cartId" ? "cart_1" : "cali_1")
        vi.stubGlobal("getCookie", () => null)
        vi.stubGlobal("parseCookies", () => ({ cart_id: "cart_1" }))
        vi.stubGlobal("createError", (data: { statusCode: number; statusMessage: string }) => Object.assign(new Error(data.statusMessage), data))
        vi.stubGlobal("readBody", async () => ({ variant_id: "variant_1", quantity: 4 }))
        retrieveExpandedCart.mockResolvedValue({ id: "cart_1" })
    })

    it("updates the existing line directly without deleting it", async () => {
        const handler = (await import("../../../../server/api/cart/line-items/[cartId]/[lineItemId]")).default
        readChangedCart.mockResolvedValueOnce({ id: "cart_1", items: [] })
        await expect(handler({} as never)).resolves.toEqual({ success: true, cart: { id: "cart_1", items: [] } })

        expect(fetchMedusaJson).toHaveBeenCalledTimes(1)
        expect(fetchMedusaJson).toHaveBeenCalledWith({}, "/store/carts/cart_1/line-items/cali_1", {
            method: "POST", body: JSON.stringify({ quantity: 4 })
        })
    })

    it("reports success when only reading the changed cart back fails", async () => {
        readChangedCart.mockResolvedValueOnce(null)
        const handler = (await import("../../../../server/api/cart/line-items/[cartId]/[lineItemId]")).default

        await expect(handler({} as never)).resolves.toEqual({ success: true, cart: null })
    })

    it("refuses a cart that is not the browser's own", async () => {
        vi.stubGlobal("parseCookies", () => ({ cart_id: "cart_other" }))
        const handler = (await import("../../../../server/api/cart/line-items/[cartId]/[lineItemId]")).default

        await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 403, statusMessage: "api.cart.notFound" })
        expect(fetchMedusaJson).not.toHaveBeenCalled()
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
        fetchMedusaJson.mockRejectedValueOnce(PAYMENT_SESSION_ERROR)
        const currentCart = { id: "cart_1", region_id: "reg_1", items: [
            { id: "cali_1", variant_id: "variant_actual", quantity: 2 },
            { id: "cali_2", variant_id: "variant_2", quantity: 1 }
        ] }
        retrieveExpandedCart.mockResolvedValueOnce(currentCart)
        createCartWithItems.mockResolvedValueOnce({ id: "cart_new" })

        const handler = (await import("../../../../server/api/cart/line-items/[cartId]/[lineItemId]")).default
        await expect(handler({} as never)).resolves.toEqual({
            success: true,
            cart: { id: "cart_new" },
            recovered: true
        })

        expect(createCartWithItems).toHaveBeenCalledWith({}, "reg_1", null, [
            { id: "cali_1", variant_id: "variant_actual", quantity: 4 },
            { id: "cali_2", variant_id: "variant_2", quantity: 1 }
        ])
        expect(setCookie).toHaveBeenCalledWith({}, "cart_id", "cart_new", { path: "/" })
    })

    it("never replaces a cart that is already paid, which would be paid for again", async () => {
        const paid = createMedusaError(400, { message: "PaymentIntent pi_1 succeeded and wasn't refunded, so its payment session can't be deleted" })
        fetchMedusaJson.mockRejectedValueOnce(paid)
        const handler = (await import("../../../../server/api/cart/line-items/[cartId]/[lineItemId]")).default

        await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 400, statusMessage: "api.refusal.cartAlreadyPaid" })
        expect(createCartWithItems).not.toHaveBeenCalled()
        expect(setCookie).not.toHaveBeenCalled()
    })

    it("does not create a replacement item when the line is missing during recovery", async () => {
        fetchMedusaJson.mockRejectedValueOnce(PAYMENT_SESSION_ERROR)
        retrieveExpandedCart.mockResolvedValueOnce({ id: "cart_1", items: [] })
        const handler = (await import("../../../../server/api/cart/line-items/[cartId]/[lineItemId]")).default

        await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 404 })
        expect(createCartWithItems).not.toHaveBeenCalled()
    })

    it("refuses a line item id that is not a Medusa id, so it cannot change the Medusa path", async () => {
        vi.stubGlobal("getRouterParam", (_event: unknown, name: string) => name === "cartId" ? "cart_1" : "%2e%2e")
        const handler = (await import("../../../../server/api/cart/line-items/[cartId]/[lineItemId]")).default

        await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 400, statusMessage: "api.cart.itemNotFound" })
        expect(fetchMedusaJson).not.toHaveBeenCalled()
    })

    it("rebuilds a cart Medusa will not change with an added item, and one left empty by a removal", async () => {
        const items = [{ id: "cali_1", variant_id: "variant_1", quantity: 2 }]
        retrieveExpandedCart.mockResolvedValue({ id: "cart_1", region_id: "reg_1", items })
        createCartWithItems.mockResolvedValue({ id: "cart_new" })
        fetchMedusaJson.mockRejectedValueOnce(PAYMENT_SESSION_ERROR).mockRejectedValueOnce(PAYMENT_SESSION_ERROR)

        vi.stubGlobal("readBody", async () => ({ cartId: "cart_1", variant_id: "variant_1", quantity: 3 }))
        const add = (await import("../../../../server/api/cart/line-items")).default
        await expect(add({} as never)).resolves.toMatchObject({ recovered: true, cart: { id: "cart_new" } })
        expect(createCartWithItems).toHaveBeenLastCalledWith({}, "reg_1", null, [{ ...items[0], quantity: 5 }])

        const remove = (await import("../../../../server/api/cart/line-items/delete/[cartId]/[lineItemId].delete")).default
        await expect(remove({} as never)).resolves.toMatchObject({ recovered: true, cart: { id: "cart_new" } })
        expect(createCartWithItems).toHaveBeenLastCalledWith({}, "reg_1", null, [])
    })
})
