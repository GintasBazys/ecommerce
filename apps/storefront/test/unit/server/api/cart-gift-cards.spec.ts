import { beforeEach, describe, expect, it, vi } from "vitest"

const { fetchMedusaJson, assertCartOwnership } = vi.hoisted(() => ({
    fetchMedusaJson: vi.fn(),
    assertCartOwnership: vi.fn((_event: unknown, id: string) => id)
}))

vi.mock("../../../../server/utils/medusa-proxy", () => ({ fetchMedusaJson }))
vi.mock("../../../../server/utils/cart", () => ({ assertCartOwnership }))

const routes = {
    apply: { path: "../../../../server/api/cart/apply-gift-card", method: "POST", message: "Could not apply this gift card." },
    remove: { path: "../../../../server/api/cart/remove-gift-card", method: "DELETE", message: "Could not remove this gift card." }
} as const

describe.each(Object.entries(routes))("cart gift card %s route", (_name, route) => {
    beforeEach(() => {
        fetchMedusaJson.mockReset()
        assertCartOwnership.mockClear()
        vi.stubGlobal("defineEventHandler", <T>(handler: T) => handler)
        vi.stubGlobal("createError", (data: { statusCode: number; statusMessage: string }) => Object.assign(new Error(data.statusMessage), data))
    })

    it("sends the trimmed code for the visitor's own cart", async () => {
        vi.stubGlobal("readBody", async () => ({ cartId: "cart_1", code: "  GIFT-AAAA-BBBB  " }))
        const handler = (await import(route.path)).default

        await expect(handler({} as never)).resolves.toEqual({ success: true })
        expect(assertCartOwnership).toHaveBeenCalledWith({}, "cart_1")
        expect(fetchMedusaJson).toHaveBeenCalledWith(
            {},
            "/store/carts/cart_1/gift-cards",
            { method: route.method, body: JSON.stringify({ code: "GIFT-AAAA-BBBB" }) },
            route.message
        )
    })

    it("rejects a missing cart or a blank code without calling Medusa", async () => {
        const handler = (await import(route.path)).default

        vi.stubGlobal("readBody", async () => ({ cartId: "cart_1", code: "   " }))
        await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 400 })
        vi.stubGlobal("readBody", async () => ({ code: "GIFT-AAAA" }))
        await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 400 })
        expect(fetchMedusaJson).not.toHaveBeenCalled()
    })
})
