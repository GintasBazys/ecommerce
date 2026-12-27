import { beforeEach, describe, expect, it, vi } from "vitest"

import { assertMedusaResponse } from "../../../../server/utils/medusa-proxy"
import { stubRouteGlobals } from "../../../utils/server-route"

const { createCartWithItems, retrieveExpandedCart, syncCartContext } = vi.hoisted(() => ({
    createCartWithItems: vi.fn(),
    retrieveExpandedCart: vi.fn(),
    syncCartContext: vi.fn((_event: unknown, cart: unknown, _context: unknown) => cart)
}))

vi.mock("../../../../server/utils/cart", () => ({
    createCartWithItems,
    getCartContext: (_event: unknown, regionId: string) => ({ countryCode: "lt", regionId }),
    getCartCookieOptions: () => ({ path: "/" }),
    getSessionCartId: () => "cart_current",
    retrieveExpandedCart,
    syncCartContext
}))

const setCookie = vi.fn()

// Medusa's answer to reading the current cart, with the error the proxy makes of a refusal.
function answer(status: number, body: { cart?: unknown; [key: string]: unknown }) {
    retrieveExpandedCart.mockImplementation(async () => {
        await assertMedusaResponse(new Response(JSON.stringify(body), { status }))
        return body.cart
    })
}

async function requestCart(method: string, query: Record<string, string> = {}) {
    vi.stubGlobal("getQuery", () => ({ region_id: "reg_1", ...query }))
    const handler = (await import("../../../../server/api/cart/cart")).default
    return handler({ method } as never)
}

describe("cart route", () => {
    beforeEach(() => {
        vi.clearAllMocks()
        stubRouteGlobals({})
        vi.stubGlobal("setCookie", setCookie)
        vi.spyOn(console, "error").mockImplementation(() => {})
        createCartWithItems.mockResolvedValue({ id: "cart_new" })
        answer(200, { cart: { id: "cart_current", completed_at: null } })
    })

    it("keeps the current cart on GET, so a link on another site cannot empty it", async () => {
        await expect(requestCart("GET", { force_new: "1" })).resolves.toMatchObject({ cart: { id: "cart_current" } })

        expect(retrieveExpandedCart).toHaveBeenCalledTimes(1)
        expect(syncCartContext).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ id: "cart_current" }), { countryCode: "lt", regionId: "reg_1" })
        expect(createCartWithItems).not.toHaveBeenCalled()
        expect(setCookie).not.toHaveBeenCalled()
    })

    it("starts a new cart on POST", async () => {
        await expect(requestCart("POST")).resolves.toMatchObject({ cart: { id: "cart_new" } })

        expect(setCookie).toHaveBeenCalledWith(expect.anything(), "cart_id", "cart_new", { path: "/" })
    })

    it("starts a new cart when Medusa no longer has the current one", async () => {
        answer(404, { type: "not_found", message: "Cart id not found: cart_current" })

        await expect(requestCart("GET")).resolves.toMatchObject({ cart: { id: "cart_new" } })
        expect(setCookie).toHaveBeenCalledWith(expect.anything(), "cart_id", "cart_new", { path: "/" })
    })

    it("starts a new cart when the current one has become an order", async () => {
        answer(200, { cart: { id: "cart_current", completed_at: "2026-12-27T10:00:00.000Z" } })

        await expect(requestCart("GET")).resolves.toMatchObject({ cart: { id: "cart_new" } })
    })

    it.each([429, 500, 503])("keeps the shopper's cart when Medusa answers %s", async (status) => {
        answer(status, { message: "Something went wrong" })

        await expect(requestCart("GET")).rejects.toMatchObject({ statusMessage: "api.generic" })
        expect(createCartWithItems).not.toHaveBeenCalled()
        expect(setCookie).not.toHaveBeenCalled()
    })
})
