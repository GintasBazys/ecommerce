import { beforeEach, describe, expect, it, vi } from "vitest"

const { createCartWithItems, retrieveExpandedCart } = vi.hoisted(() => ({ createCartWithItems: vi.fn(), retrieveExpandedCart: vi.fn() }))

vi.mock("../../../../server/utils/medusa-proxy", () => ({
    fetchMedusaResponse: async () => new Response("{}"),
    toUpstreamError: (error: unknown) => error
}))
vi.mock("../../../../server/utils/cart", () => ({
    CART_FIELDS: "id",
    createCartWithItems,
    getCartCookieOptions: () => ({ path: "/" }),
    getSessionCartId: () => "cart_current",
    retrieveExpandedCart,
    syncCartContext: (_event: unknown, cart: unknown) => cart
}))
vi.mock("../../../../server/utils/region", () => ({ getRequiredRegionId: () => "reg_1" }))

const setCookie = vi.fn()

async function requestCart(method: string, query: Record<string, string> = {}) {
    vi.stubGlobal("getQuery", () => query)
    const handler = (await import("../../../../server/api/cart/cart")).default
    return handler({ method } as never)
}

describe("cart route", () => {
    beforeEach(() => {
        vi.clearAllMocks()
        vi.stubGlobal("defineEventHandler", <T>(handler: T) => handler)
        vi.stubGlobal("getCookie", () => null)
        vi.stubGlobal("setCookie", setCookie)
        createCartWithItems.mockResolvedValue({ id: "cart_new" })
        retrieveExpandedCart.mockResolvedValue({ id: "cart_current" })
    })

    it("keeps the current cart on GET, so a link on another site cannot empty it", async () => {
        await expect(requestCart("GET", { force_new: "1" })).resolves.toMatchObject({ cart: { id: "cart_current" } })

        expect(createCartWithItems).not.toHaveBeenCalled()
        expect(setCookie).not.toHaveBeenCalled()
    })

    it("starts a new cart on POST", async () => {
        await expect(requestCart("POST")).resolves.toMatchObject({ cart: { id: "cart_new" } })

        expect(setCookie).toHaveBeenCalledWith(expect.anything(), "cart_id", "cart_new", { path: "/" })
    })
})
