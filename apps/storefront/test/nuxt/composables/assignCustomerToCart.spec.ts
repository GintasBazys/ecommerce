import { registerEndpoint } from "@nuxt/test-utils/runtime"
import { createError, readBody } from "h3"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { useCustomerAuth } from "~/composables/auth/useCustomerAuth"
import { assignCustomerToCart, tryAssignCustomerToCart } from "~/utils/assignCustomerToCart"

type Cart = NonNullable<ReturnType<typeof useCartStore>["cart"]>

const CUSTOMER = { id: "cus_owner", email: "owner@example.test" }
const assignEndpoint = vi.fn()

registerEndpoint("/api/account/assign-customer", { method: "POST", handler: async (event) => assignEndpoint(await readBody(event)) })
registerEndpoint("/api/account/login", { method: "POST", handler: () => ({ success: true, customer: CUSTOMER }) })
registerEndpoint("/api/account/register", { method: "POST", handler: () => ({ success: true, customer: CUSTOMER }) })
registerEndpoint("/api/wishlist", () => ({ wishlist: [] }))

function setCart(customerId: string | null) {
    const cartStore = useCartStore()
    cartStore.cart = { id: "cart_1", items: [], customer_id: customerId } as unknown as Cart
    return cartStore
}

describe("linking the cart to a signed-in customer", () => {
    beforeEach(() => {
        assignEndpoint.mockReset().mockReturnValue({ cart: { id: "cart_1", items: [], customer_id: CUSTOMER.id } })
        vi.spyOn(console, "error").mockImplementation(() => {})
    })

    // Medusa gives a cart with a guest's email a customer_id too, of a guest customer without an account.
    it.each([null, "cus_guest"])("links a guest cart (customer %s)", async (customerId) => {
        const cartStore = setCart(customerId)

        await assignCustomerToCart(cartStore, CUSTOMER.id)

        expect(assignEndpoint).toHaveBeenCalledWith({ cartId: "cart_1" })
        expect(cartStore.cart?.customer_id).toBe(CUSTOMER.id)
    })

    it("sends nothing for a cart that is theirs already", async () => {
        await assignCustomerToCart(setCart(CUSTOMER.id), CUSTOMER.id)

        expect(assignEndpoint).not.toHaveBeenCalled()
    })

    // 401: the session ended while the page still shows the customer as signed in.
    it.each([400, 401])("keeps the guest cart when linking fails on a page load, and reports it at checkout (%s)", async (statusCode) => {
        assignEndpoint.mockImplementation(() => {
            throw createError({ statusCode, statusMessage: "api.generic" })
        })
        const cartStore = setCart("cus_guest")

        await expect(tryAssignCustomerToCart(cartStore, CUSTOMER.id)).resolves.toBeUndefined()
        expect(cartStore.cart?.customer_id).toBe("cus_guest")
        await expect(assignCustomerToCart(cartStore, CUSTOMER.id)).rejects.toMatchObject({ statusCode })
    })

    it("links the cart when the shopper signs in or registers, on any page", async () => {
        const auth = useCustomerAuth()

        setCart(null)
        await auth.login("owner@example.test", "secret", "token")
        expect(assignEndpoint).toHaveBeenCalledTimes(1)

        setCart(null)
        await auth.register({ email: "owner@example.test", password: "Secret-1", first_name: "Ona", last_name: "Onaitė", turnstileToken: "token" })
        expect(assignEndpoint).toHaveBeenCalledTimes(2)
    })
})
