import { beforeEach, describe, expect, it, vi } from "vitest"

import { stubRouteGlobals } from "../../../utils/server-route"

const { fetchMedusaJson } = vi.hoisted(() => ({ fetchMedusaJson: vi.fn() }))

vi.mock("../../../../server/utils/medusa-proxy", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../../../../server/utils/medusa-proxy")>()),
    fetchMedusaJson
}))

const ADDRESS = {
    first_name: "Ona",
    last_name: "Onaitė",
    address_1: "Gedimino pr. 1",
    city: "Vilnius",
    postal_code: "01103",
    country_code: "LT",
    phone: "+370 600 00000"
}
const SAVED_ADDRESS = { ...ADDRESS, address_2: "", province: "", country_code: "lt", company: "" }

// What the last changing request sent to Medusa.
function sentBody() {
    const call = fetchMedusaJson.mock.calls.find(([, , options]) => options?.method === "POST")
    return call ? [call[1], JSON.parse(call[2].body)] : null
}

// The routes that put the shopper's checkout details on their own cart.
describe("checkout cart routes", () => {
    beforeEach(() => {
        fetchMedusaJson.mockReset().mockResolvedValue({ cart: { id: "cart_1" } })
        vi.stubGlobal("parseCookies", () => ({ cart_id: "cart_1" }))
        vi.stubGlobal("getCookie", () => undefined)
        vi.stubGlobal("getQuery", () => ({}))
    })

    it("saves both addresses trimmed, without anything else from the request", async () => {
        stubRouteGlobals({
            billing_address: { ...ADDRESS, first_name: "  Ona ", metadata: { admin: true } },
            shipping_address: { ...ADDRESS, province: " Vilnius " }
        })
        const handler = (await import("../../../../server/api/cart/update")).default

        await expect(handler({} as never)).resolves.toEqual({ cart: { id: "cart_1" } })
        expect(sentBody()).toEqual([
            "/store/carts/cart_1",
            { billing_address: SAVED_ADDRESS, shipping_address: { ...SAVED_ADDRESS, province: "Vilnius" } }
        ])
    })

    it.each([
        [{ ...ADDRESS, address_1: "   " }, "api.address.incomplete"],
        [{ ...ADDRESS, phone: "       " }, "api.address.incomplete"],
        [{ ...ADDRESS, phone: "- - - -" }, "api.address.phone"],
        [undefined, "api.address.required"]
    ])("refuses an unusable address (%#)", async (address, message) => {
        stubRouteGlobals({})
        const handler = (await import("../../../../server/api/cart/update")).default

        for (const body of [{ billing_address: address, shipping_address: ADDRESS }, { billing_address: ADDRESS, shipping_address: address }]) {
            stubRouteGlobals(body)
            await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 400, statusMessage: message })
        }
        expect(fetchMedusaJson).not.toHaveBeenCalled()
    })

    it("saves a guest's email on the cart", async () => {
        stubRouteGlobals({ email: " guest@example.test " })
        const handler = (await import("../../../../server/api/cart/set-guest")).default

        await handler({} as never)
        expect(sentBody()).toEqual(["/store/carts/cart_1", expect.objectContaining({ email: "guest@example.test" })])
    })

    it.each(["", "not-an-email", undefined])("refuses a guest email that is not one: %s", async (email) => {
        stubRouteGlobals({ email })
        const handler = (await import("../../../../server/api/cart/set-guest")).default

        await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 400, statusMessage: "api.validation.email" })
        expect(fetchMedusaJson).not.toHaveBeenCalled()
    })

    it("puts the chosen delivery option on the cart", async () => {
        stubRouteGlobals({ cart_id: "cart_1", option_id: "so_1" })
        const handler = (await import("../../../../server/api/orders/shipping-methods")).default

        await handler({} as never)
        expect(sentBody()).toEqual(["/store/carts/cart_1/shipping-methods", { option_id: "so_1" }])
    })

    it("links the cart to the signed-in customer and returns it", async () => {
        stubRouteGlobals({ cartId: "cart_1" })
        const handler = (await import("../../../../server/api/account/assign-customer")).default

        await expect(handler({} as never)).resolves.toEqual({ cart: { id: "cart_1" } })
        expect(fetchMedusaJson).toHaveBeenNthCalledWith(1, {}, "/store/carts/cart_1/customer", { method: "POST" })
    })

    it("refuses another browser's cart", async () => {
        stubRouteGlobals({ cartId: "cart_other", cart_id: "cart_other", option_id: "so_1" })

        for (const load of [() => import("../../../../server/api/orders/shipping-methods"), () => import("../../../../server/api/account/assign-customer")]) {
            const handler = (await load()).default
            await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 403, statusMessage: "api.cart.notFound" })
        }
        expect(fetchMedusaJson).not.toHaveBeenCalled()
    })
})
