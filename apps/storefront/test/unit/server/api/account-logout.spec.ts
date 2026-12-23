import { beforeEach, describe, expect, it, vi } from "vitest"

import { createH3Error } from "~~/test/utils/server-route"

const { fetchMedusaResponse, assertMedusaResponse, retrieveExpandedCart, createCartWithItems, getSessionCartId } = vi.hoisted(() => ({
    fetchMedusaResponse: vi.fn(),
    assertMedusaResponse: vi.fn(),
    retrieveExpandedCart: vi.fn(),
    createCartWithItems: vi.fn(),
    getSessionCartId: vi.fn()
}))

vi.mock("../../../../server/utils/medusa-proxy", () => ({
    fetchMedusaResponse,
    assertMedusaResponse,
    toUpstreamError: (error: unknown) => error
}))
vi.mock("../../../../server/utils/cart", () => ({
    createCartWithItems,
    getCartCookieOptions: () => ({ path: "/" }),
    getSessionCartId,
    retrieveExpandedCart
}))

const setCookie = vi.fn()
const deleteCookie = vi.fn()

const event = { method: "POST" }

async function logout(request: { method: string } = event) {
    const handler = (await import("../../../../server/api/account/logout")).default
    return handler(request as never)
}

describe("account logout", () => {
    beforeEach(() => {
        vi.clearAllMocks()
        vi.stubGlobal("defineEventHandler", <T>(handler: T) => handler)
        vi.stubGlobal("getCookie", (_event: unknown, name: string) => (name === "country_code" ? "de" : null))
        vi.stubGlobal("setCookie", setCookie)
        vi.stubGlobal("deleteCookie", deleteCookie)
        fetchMedusaResponse.mockResolvedValue({ ok: true })
        assertMedusaResponse.mockResolvedValue(undefined)
    })

    it("moves the items to a new anonymous cart so the customer's details stay behind", async () => {
        const items = [{ id: "item_1", variant_id: "variant_1", quantity: 2 }]
        getSessionCartId.mockReturnValue("cart_customer")
        retrieveExpandedCart.mockResolvedValue({ id: "cart_customer", region_id: "reg_1", items, email: "member@example.com" })
        createCartWithItems.mockResolvedValue({ id: "cart_guest" })

        await expect(logout()).resolves.toMatchObject({ success: true })

        expect(retrieveExpandedCart.mock.invocationCallOrder[0]).toBeLessThan(fetchMedusaResponse.mock.invocationCallOrder[0]!)
        expect(createCartWithItems).toHaveBeenCalledWith(event, "reg_1", "de", items, { cookie: "" })
        expect(setCookie).toHaveBeenCalledWith(event, "cart_id", "cart_guest", { path: "/" })
    })

    it("drops the cart cookie when the guest cart cannot be created", async () => {
        getSessionCartId.mockReturnValue("cart_customer")
        retrieveExpandedCart.mockResolvedValue({ id: "cart_customer", region_id: "reg_1", items: [] })
        createCartWithItems.mockRejectedValue(new Error("Medusa unavailable"))
        vi.spyOn(console, "error").mockImplementation(() => {})

        await logout()

        expect(setCookie).not.toHaveBeenCalledWith(event, "cart_id", expect.anything(), expect.anything())
        expect(deleteCookie).toHaveBeenCalledWith(event, "cart_id", { path: "/" })
    })

    it("leaves carts alone when there is none", async () => {
        getSessionCartId.mockReturnValue(null)

        await logout()

        expect(retrieveExpandedCart).not.toHaveBeenCalled()
        expect(createCartWithItems).not.toHaveBeenCalled()
        expect(deleteCookie).toHaveBeenCalledWith(event, "connect.sid", expect.objectContaining({ path: "/" }))
    })

    it("does nothing on GET, so a link on another site cannot sign the shopper out", async () => {
        vi.stubGlobal("createError", createH3Error)

        await expect(logout({ method: "GET" })).rejects.toMatchObject({ statusCode: 405 })
        expect(fetchMedusaResponse).not.toHaveBeenCalled()
        expect(deleteCookie).not.toHaveBeenCalled()
    })
})
