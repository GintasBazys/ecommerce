import { beforeEach, describe, expect, it, vi } from "vitest"

import { stubRouteGlobals } from "../../../utils/server-route"

const { fetchMedusaResponse, fetchMedusaJson, grantOrderAccess } = vi.hoisted(() => ({
    fetchMedusaResponse: vi.fn(),
    fetchMedusaJson: vi.fn(),
    grantOrderAccess: vi.fn()
}))

vi.mock("../../../../server/utils/medusa-proxy", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../../../../server/utils/medusa-proxy")>()),
    fetchMedusaResponse,
    fetchMedusaJson,
    forwardSetCookies: vi.fn(),
    getSetCookieHeaders: () => []
}))
vi.mock("../../../../server/utils/order-access", () => ({ grantOrderAccess }))

describe("complete cart route", () => {
    const deleteCookie = vi.fn()

    beforeEach(() => {
        fetchMedusaResponse.mockReset()
        fetchMedusaJson.mockReset().mockResolvedValue({ cart: { id: "cart_1", email: "shopper@example.test" } })
        grantOrderAccess.mockReset()
        deleteCookie.mockReset()
        stubRouteGlobals({ cartId: "cart_1" })
        vi.stubGlobal("parseCookies", () => ({ cart_id: "cart_1" }))
        vi.stubGlobal("deleteCookie", deleteCookie)
        vi.stubGlobal("getHeader", () => undefined)
        vi.spyOn(console, "error").mockImplementation(() => {})
    })

    it("explains a declined payment and keeps the cart", async () => {
        fetchMedusaResponse.mockResolvedValue(
            new Response(
                JSON.stringify({ type: "cart", cart: { id: "cart_1" }, error: { type: "payment_authorization_error", message: "Card declined" } }),
                { status: 200 }
            )
        )
        const handler = (await import("../../../../server/api/cart/complete-cart")).default

        await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 400, data: { customerMessage: "api.paymentDeclined" } })
        expect(deleteCookie).not.toHaveBeenCalled()
        expect(grantOrderAccess).not.toHaveBeenCalled()
    })

    it("explains a stock refusal and keeps the cart", async () => {
        fetchMedusaResponse.mockResolvedValue(
            new Response(JSON.stringify({ type: "not_allowed", message: "Some variant does not have the required inventory" }), { status: 400 })
        )
        const handler = (await import("../../../../server/api/cart/complete-cart")).default

        await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 400, data: { customerMessage: "api.refusal.insufficientStock" } })
        expect(deleteCookie).not.toHaveBeenCalled()
        expect(grantOrderAccess).not.toHaveBeenCalled()
    })

    it("logs an answer that is neither an order nor a payment refusal, and keeps the cart", async () => {
        fetchMedusaResponse.mockResolvedValue(new Response(JSON.stringify({ type: "cart", cart: { id: "cart_1" } }), { status: 200 }))
        const handler = (await import("../../../../server/api/cart/complete-cart")).default

        await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 502, statusMessage: "api.generic" })
        expect(console.error).toHaveBeenCalledWith("Cart completion returned no order", expect.objectContaining({ type: "cart" }))
        expect(deleteCookie).not.toHaveBeenCalled()
    })

    it("clears the cart once Medusa creates the order", async () => {
        fetchMedusaResponse.mockResolvedValue(new Response(JSON.stringify({ type: "order", order: { id: "order_1" } }), { status: 200 }))
        const handler = (await import("../../../../server/api/cart/complete-cart")).default

        await expect(handler({} as never)).resolves.toMatchObject({ order: { id: "order_1" } })
        expect(fetchMedusaResponse).toHaveBeenCalledWith({}, "/store/carts/cart_1/complete", { method: "POST", timeoutMs: 60_000 })
        expect(deleteCookie).toHaveBeenCalledWith({}, "cart_id", { path: "/" })
        expect(grantOrderAccess).toHaveBeenCalledWith({}, "order_1")
    })

    it("refuses a cart that is not the browser's own", async () => {
        vi.stubGlobal("parseCookies", () => ({ cart_id: "cart_other" }))
        const handler = (await import("../../../../server/api/cart/complete-cart")).default

        await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 403, statusMessage: "api.cart.notFound" })
        expect(fetchMedusaJson).not.toHaveBeenCalled()
        expect(fetchMedusaResponse).not.toHaveBeenCalled()
    })

    it("places no order for a cart without an email", async () => {
        fetchMedusaJson.mockResolvedValue({ cart: { id: "cart_1", email: null } })
        const handler = (await import("../../../../server/api/cart/complete-cart")).default

        await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 400, statusMessage: "api.checkout.emailRequired" })
        expect(fetchMedusaResponse).not.toHaveBeenCalled()
    })
})
