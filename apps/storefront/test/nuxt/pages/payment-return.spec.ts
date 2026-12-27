import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { createError, readBody } from "h3"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import PaymentReturnPage from "~/pages/payment-return.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

const { createNewCart, push, retrievePaymentIntent } = vi.hoisted(() => ({
    createNewCart: vi.fn(),
    push: vi.fn(),
    retrievePaymentIntent: vi.fn()
}))

vi.mock("@stripe/stripe-js/pure", () => ({ loadStripe: async () => ({ retrievePaymentIntent }) }))
mockNuxtImport("useRouter", (original) => () => ({ ...original(), push }))
mockNuxtImport("createNewCart", () => createNewCart)

const completeEndpoint = vi.fn()
registerEndpoint("/api/cart/complete-cart", { method: "POST", handler: async (event) => completeEndpoint(await readBody(event)) })

const RETURN_URL = "/payment-return?cart=cart_1&payment_intent=pi_1&payment_intent_client_secret=pi_1_secret_1&redirect_status=succeeded"

async function openPage({ status, route = RETURN_URL, cookie = "cart_1" }: { status?: string; route?: string; cookie?: string | null }) {
    document.cookie = cookie ? `cart_id=${cookie}; path=/` : "cart_id=; Max-Age=0; path=/"
    retrievePaymentIntent.mockResolvedValue(status ? { paymentIntent: { status } } : { error: { message: "No such payment" } })
    return trackWrapper(await mountSuspended(PaymentReturnPage, { route }))
}

describe("payment return page", () => {
    beforeEach(() => {
        vi.clearAllMocks()
        completeEndpoint.mockReset().mockReturnValue({ order: { id: "order_1" } })
        vi.spyOn(console, "error").mockImplementation(() => {})
        vi.spyOn(useCartStore(), "loadCart").mockResolvedValue(undefined)
    })

    afterEach(() => {
        cleanupMountedWrappers()
        document.cookie = "cart_id=; Max-Age=0; path=/"
    })

    it("places the order for a paid cart, opens its confirmation and starts a new cart", async () => {
        await openPage({ status: "succeeded" })

        await vi.waitFor(() => expect(createNewCart).toHaveBeenCalledTimes(1))
        expect(retrievePaymentIntent).toHaveBeenCalledWith("pi_1_secret_1")
        expect(completeEndpoint).toHaveBeenCalledWith({ cartId: "cart_1" })
        expect(push).toHaveBeenCalledWith("/order-completed?orderId=order_1")
    })

    // The page's address says redirect_status=succeeded in every test: only Stripe's own answer counts.
    it.each(["requires_payment_method", "canceled", "requires_action"])("sends a shopper who did not pay back to checkout (%s)", async (status) => {
        const wrapper = await openPage({ status })

        await vi.waitFor(() => expect(wrapper.get("h1").text()).toBe("Payment not completed"))
        expect(wrapper.get('a[href="/checkout"]').text()).toBe("Back to checkout")
        expect(completeEndpoint).not.toHaveBeenCalled()
        expect(useCartStore().loadCart).toHaveBeenCalledTimes(1)
    })

    it("asks a shopper whose bank is still confirming to wait, and checks again when they ask", async () => {
        const wrapper = await openPage({ status: "processing" })

        await vi.waitFor(() => expect(wrapper.text()).toContain("You don't need to pay again"))
        // Loading the cart here could replace its cookie once the order is placed.
        expect(useCartStore().loadCart).not.toHaveBeenCalled()

        retrievePaymentIntent.mockResolvedValue({ paymentIntent: { status: "succeeded" } })
        await wrapper.get("button").trigger("click")

        await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/order-completed?orderId=order_1"))
    })

    it.each([null, "cart_new"])("does not touch another cart when the browser no longer has the paid one (%s)", async (cookie) => {
        const wrapper = await openPage({ status: "succeeded", cookie })

        await vi.waitFor(() => expect(wrapper.get("h1").text()).toBe("We received your payment"))
        expect(completeEndpoint).not.toHaveBeenCalled()
        // The header still needs the cart they have now.
        expect(useCartStore().loadCart).toHaveBeenCalledTimes(1)
    })

    it("asks not to pay again when a paid order could not be placed, and tries again", async () => {
        completeEndpoint.mockImplementationOnce(() => {
            throw createError({ statusCode: 503, statusMessage: "api.unavailable" })
        })
        const wrapper = await openPage({ status: "succeeded" })

        await vi.waitFor(() => expect(wrapper.text()).toContain("don't pay again"))
        // Medusa may have refunded the payment, and trying again would never work then.
        expect(wrapper.get('a[href="/checkout"]').text()).toBe("Back to checkout")
        await wrapper.get("button").trigger("click")

        await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/order-completed?orderId=order_1"))
    })

    it("does not call a payment failed when Stripe cannot be asked", async () => {
        const wrapper = await openPage({})

        await vi.waitFor(() => expect(wrapper.get("h1").text()).toBe("We couldn't confirm your order yet"))
    })

    it("sends a visitor without a payment to checkout", async () => {
        await openPage({ route: "/payment-return" })

        await vi.waitFor(() => expect(useRouter().currentRoute.value.path).toBe("/checkout"))
        expect(retrievePaymentIntent).not.toHaveBeenCalled()
    })
})
