import { mockNuxtImport, registerEndpoint } from "@nuxt/test-utils/runtime"
import { createError, readBody } from "h3"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { computed, effectScope, shallowRef } from "vue"

import type { CartDTO } from "@medusajs/types"
import type { CheckoutCart, CheckoutStep } from "~/types/checkout"

import { useCheckoutDelivery } from "~/composables/checkout/useCheckoutDelivery"
import { useCheckoutPayment } from "~/composables/checkout/useCheckoutPayment"
import { useGuestCheckoutEmailCookie } from "~/composables/checkout/useOrderCompletion"

const { confirmPayment, createElements, navigateTo, reloadNuxtApp, retrievePaymentIntent, push } = vi.hoisted(() => ({
    confirmPayment: vi.fn(),
    createElements: vi.fn(),
    navigateTo: vi.fn(),
    reloadNuxtApp: vi.fn(),
    retrievePaymentIntent: vi.fn(),
    push: vi.fn()
}))

vi.mock("@stripe/stripe-js/pure", () => ({
    loadStripe: async () => ({ elements: createElements, confirmPayment, retrievePaymentIntent })
}))
mockNuxtImport("useRouter", (original) => () => ({ ...original(), push }))
mockNuxtImport("navigateTo", () => navigateTo)
mockNuxtImport("reloadNuxtApp", () => reloadNuxtApp)
mockNuxtImport("createNewCart", () => vi.fn())

const shippingOptionsEndpoint = vi.fn()
const shippingMethodsEndpoint = vi.fn()
const paymentIntentEndpoint = vi.fn()
const completeEndpoint = vi.fn()
registerEndpoint("/api/orders/shipping-options", { method: "POST", handler: () => shippingOptionsEndpoint() })
registerEndpoint("/api/orders/shipping-methods", { method: "POST", handler: async (event) => shippingMethodsEndpoint(await readBody(event)) })
registerEndpoint("/api/orders/create-payment-intent", { method: "POST", handler: async (event) => paymentIntentEndpoint(await readBody(event)) })
registerEndpoint("/api/cart/complete-cart", { method: "POST", handler: async (event) => completeEndpoint(await readBody(event)) })

const OPTIONS = ["so_a", "so_b"].map((id) => ({ id, name: id, prices: [{ amount: 5 }] }))
const secrets = () => createElements.mock.calls.map(([options]) => options.clientSecret)

function openPaymentStep() {
    document.body.innerHTML = '<div id="link-authentication-element"></div><div id="payment-element"></div>'
}

const PAID_RETURN_URL = `${window.location.origin}/payment-return?cart=cart_1&payment_intent_client_secret=secret_25`

let scope = effectScope()

// The checkout page around the composable, with a cart that Medusa changes as the options are applied. The payment
// secret follows the cart's total, as Medusa makes a new payment for a new total.
async function openCheckout({ cartOverrides = {}, chosenOptionId = null }: { cartOverrides?: Record<string, unknown>; chosenOptionId?: string | null } = {}) {
    let serverCart = {
        id: "cart_1",
        total: 20,
        updated_at: "1",
        items: [{ id: "item_1", quantity: 1 }],
        shipping_methods: [] as { shipping_option_id: string }[],
        shipping_address: { country_code: "lt", city: "Vilnius", postal_code: "01103" },
        ...cartOverrides
    }
    const cart = shallowRef<CartDTO | null | undefined>(serverCart as unknown as CartDTO)
    const currentStep = shallowRef<CheckoutStep>("payment")
    const errorMessage = shallowRef<string | null>(null)
    const assignCustomer = vi.fn(async () => {})
    const loadCart = vi.fn(async () => { cart.value = serverCart as unknown as CartDTO })
    const cartStore = { assignCustomer, loadCart } as unknown as ReturnType<typeof useCartStore>
    const customer = shallowRef<{ id: string } | null>(null)
    const checkoutCart = computed(() => (cart.value ?? null) as unknown as CheckoutCart | null)
    const addressCompleted = computed(() => Boolean(checkoutCart.value?.shipping_address?.city))
    const storeCredit = { useStoreCredit: shallowRef(false), load: vi.fn(async () => {}), sync: vi.fn(async () => {}), reset: vi.fn() }

    shippingMethodsEndpoint.mockImplementation(({ option_id }: { option_id: string }) => {
        serverCart = { ...serverCart, total: option_id === "so_a" ? 25 : 30, shipping_methods: [{ shipping_option_id: option_id }] }
        return {}
    })
    paymentIntentEndpoint.mockImplementation(() => ({ clientSecret: `secret_${serverCart.total}`, total: serverCart.total }))

    const { delivery, payment } = scope.run(() => {
        const delivery = useCheckoutDelivery({ cartStore, checkoutCart, addressCompleted, currencyCode: computed(() => "eur"), errorMessage })
        const cartFingerprint = computed(() => `${cart.value?.id}|${cart.value?.total}`)
        return { delivery, payment: useCheckoutPayment({ cartStore, customer, checkoutCart, currentStep, addressCompleted, cartFingerprint, errorMessage, delivery, storeCredit }) }
    })!
    delivery.selectedOptionId.value = chosenOptionId
    await payment.start()
    await vi.waitFor(() => expect(delivery.isLoading.value).toBe(false))

    // Another tab changes the cart, so Medusa has another payment for it.
    const changeCartElsewhere = (total: number) => { serverCart = { ...serverCart, total } }

    return { assignCustomer, cart, loadCart, changeCartElsewhere, currentStep, customer, delivery, errorMessage, payment, storeCredit }
}

// A shopper who picked option A and sees its payment form.
async function openReadyToPay() {
    const checkout = await openCheckout({ chosenOptionId: "so_a" })
    await showsFormFor(checkout.payment, "secret_25")
    return checkout
}

async function showsFormFor(payment: ReturnType<typeof useCheckoutPayment>, secret: string) {
    // Each change waits for the refresh delay, and one made during a refresh adds another.
    await vi.waitFor(() => expect([payment.clientSecret.value, payment.isPaymentInitializing.value]).toEqual([secret, false]), { timeout: 3000 })
}

describe("useCheckoutPayment", () => {
    beforeEach(() => {
        vi.clearAllMocks()
        vi.spyOn(console, "error").mockImplementation(() => {})
        openPaymentStep()
        shippingOptionsEndpoint.mockReturnValue(OPTIONS)
        completeEndpoint.mockReturnValue({ order: { id: "order_1" } })
        createElements.mockImplementation(() => ({
            create: () => ({ mount: vi.fn(), destroy: vi.fn() }),
            fetchUpdates: vi.fn(async () => {})
        }))
        confirmPayment.mockResolvedValue({ paymentIntent: { status: "succeeded" } })
        retrievePaymentIntent.mockResolvedValue({ paymentIntent: { status: "requires_payment_method" } })
    })

    afterEach(() => {
        scope.stop()
        scope = effectScope()
        document.body.innerHTML = ""
    })

    it("puts the delivery option on the cart, shows the payment form and places the order", async () => {
        const { payment } = await openReadyToPay()
        const guestEmailCookie = useGuestCheckoutEmailCookie()
        guestEmailCookie.value = "guest@example.test"

        expect(shippingMethodsEndpoint).toHaveBeenCalledWith({ cart_id: "cart_1", option_id: "so_a" })
        expect(secrets()).toEqual(["secret_25"])

        await payment.handleSubmit()

        expect(confirmPayment).toHaveBeenCalledTimes(1)
        // Where a payment method that opens another site sends the shopper back to.
        expect(confirmPayment).toHaveBeenCalledWith(
            expect.objectContaining({
                confirmParams: { return_url: `${window.location.origin}/payment-return?cart=cart_1` },
                redirect: "if_required"
            })
        )
        expect(completeEndpoint).toHaveBeenCalledWith({ cartId: "cart_1" })
        expect(push).toHaveBeenCalledWith(expect.stringContaining("order_1"))
        expect(useGuestCheckoutEmailCookie().value).toBeFalsy()
    })

    it("asks for the delivery options again after a failed load", async () => {
        shippingOptionsEndpoint.mockImplementationOnce(() => {
            throw createError({ statusCode: 502, statusMessage: "api.generic" })
        })
        const { currentStep, delivery, errorMessage } = await openCheckout()

        expect(errorMessage.value).toBeTruthy()
        expect(delivery.choosableOptions.value).toEqual([])

        currentStep.value = "address"
        await nextTick()
        currentStep.value = "payment"

        await vi.waitFor(() => expect(delivery.choosableOptions.value.map(({ id }) => id)).toEqual(["so_a", "so_b"]))
    })

    it("shows a new payment form when the total, and so the payment, changes", async () => {
        const { delivery, payment } = await openReadyToPay()

        delivery.selectedOptionId.value = "so_b"
        await showsFormFor(payment, "secret_30")

        expect(secrets()).toEqual(["secret_25", "secret_30"])
    })

    it("shows the payment form again after the step was closed", async () => {
        const { payment, currentStep } = await openReadyToPay()

        currentStep.value = "address"
        await nextTick()
        expect(payment.clientSecret.value).toBeNull()

        currentStep.value = "payment"
        await showsFormFor(payment, "secret_25")

        expect(secrets()).toEqual(["secret_25", "secret_25"])
        // Asked for once: the address is still the same.
        expect(shippingOptionsEndpoint).toHaveBeenCalledTimes(1)
    })

    it("does not show a payment form that finished loading after the step was closed", async () => {
        const { delivery, payment } = await openCheckout()
        paymentIntentEndpoint.mockImplementation(() => {
            document.body.innerHTML = ""
            return { clientSecret: "secret_25", total: 25 }
        })

        delivery.selectedOptionId.value = "so_a"
        await vi.waitFor(() => expect(paymentIntentEndpoint).toHaveBeenCalled())
        await vi.waitFor(() => expect(payment.isPaymentInitializing.value).toBe(false))

        expect(createElements).not.toHaveBeenCalled()
        expect(payment.clientSecret.value).toBeNull()
    })

    it("applies an option chosen while another one is still being prepared", async () => {
        const { delivery, payment } = await openCheckout()
        paymentIntentEndpoint.mockImplementationOnce(() => {
            delivery.selectedOptionId.value = "so_b"
            return { clientSecret: "secret_25", total: 25 }
        })

        delivery.selectedOptionId.value = "so_a"
        await showsFormFor(payment, "secret_30")

        expect(shippingMethodsEndpoint.mock.calls.map(([body]) => body.option_id)).toEqual(["so_a", "so_b"])
    })

    it("puts a choice made just before paying on the cart before charging", async () => {
        const { delivery, payment } = await openReadyToPay()
        confirmPayment.mockImplementation(async () => {
            expect(shippingMethodsEndpoint).toHaveBeenLastCalledWith({ cart_id: "cart_1", option_id: "so_b" })
            return { paymentIntent: { status: "succeeded" } }
        })

        delivery.selectedOptionId.value = "so_b"
        await payment.handleSubmit()

        expect(secrets()).toEqual(["secret_25", "secret_30"])
        expect(completeEndpoint).toHaveBeenCalledTimes(1)
    })

    it("follows a payment the bank is still processing on the return page instead of placing the order", async () => {
        const { payment } = await openReadyToPay()
        confirmPayment.mockResolvedValue({ paymentIntent: { status: "processing", client_secret: "secret_25" } })

        await payment.handleSubmit()

        expect(navigateTo).toHaveBeenCalledWith(PAID_RETURN_URL, { external: true })
        expect(completeEndpoint).not.toHaveBeenCalled()
        expect(payment.isRedirecting.value).toBe(true)
    })

    it("sends the shopper of a cart that is paid already to its order instead of showing a payment form", async () => {
        retrievePaymentIntent.mockResolvedValue({ paymentIntent: { status: "succeeded" } })
        const { payment } = await openCheckout({ chosenOptionId: "so_a" })

        await vi.waitFor(() => expect(navigateTo).toHaveBeenCalledWith(PAID_RETURN_URL, { external: true }))
        expect(createElements).not.toHaveBeenCalled()
        expect(payment.isRedirecting.value).toBe(true)
    })

    it.each([["succeeded", true], ["requires_payment_method", false]])("follows the payment of a cart that Medusa refuses to change, if there is one (%s)", async (status, isFollowed) => {
        const { delivery, errorMessage, payment } = await openReadyToPay()
        retrievePaymentIntent.mockResolvedValue({ paymentIntent: { status } })
        shippingMethodsEndpoint.mockImplementation(() => {
            throw createError({ statusCode: 400, statusMessage: "api.refusal.cartAlreadyPaid", data: { customerMessage: "api.refusal.cartAlreadyPaid" } })
        })

        delivery.selectedOptionId.value = "so_b"
        await payment.handleSubmit()

        expect(navigateTo.mock.calls).toEqual(isFollowed ? [[PAID_RETURN_URL, { external: true }]] : [])
        expect(Boolean(errorMessage.value)).toBe(!isFollowed)
        expect(confirmPayment).not.toHaveBeenCalled()
    })

    it("sends the shopper to their order, without charging again, when the payment was made meanwhile", async () => {
        const { payment } = await openReadyToPay()
        confirmPayment.mockResolvedValue({ error: { code: "payment_intent_unexpected_state" } })
        retrievePaymentIntent.mockResolvedValue({ paymentIntent: { status: "succeeded" } })

        await payment.handleSubmit()

        expect(confirmPayment).toHaveBeenCalledTimes(1)
        expect(navigateTo).toHaveBeenCalledWith(PAID_RETURN_URL, { external: true })
    })

    it("shows the new total and leaves paying to the shopper when the cart was changed in another tab", async () => {
        const { cart, changeCartElsewhere, errorMessage, payment } = await openReadyToPay()
        confirmPayment.mockResolvedValue({ error: { code: "payment_intent_unexpected_state" } })
        retrievePaymentIntent.mockImplementation(async (secret: string) => ({ paymentIntent: { status: secret === "secret_25" ? "canceled" : "requires_payment_method" } }))
        changeCartElsewhere(50)

        await payment.handleSubmit()

        expect(cart.value?.total).toBe(50)
        expect(errorMessage.value).toBe("Your cart or payment has changed. Check the total, then pay again.")
        expect(confirmPayment).toHaveBeenCalledTimes(1)
        expect(completeEndpoint).not.toHaveBeenCalled()
        await showsFormFor(payment, "secret_50")
    })

    it("shows no payment form beside another total than the one to pay", async () => {
        const { delivery, errorMessage, loadCart, payment } = await openCheckout()
        loadCart.mockResolvedValue(undefined)

        delivery.selectedOptionId.value = "so_a"
        await vi.waitFor(() => expect(errorMessage.value).toBeTruthy())
        expect(createElements).not.toHaveBeenCalled()
        expect(payment.clientSecret.value).toBeNull()

        await payment.handleSubmit()
        expect(confirmPayment).not.toHaveBeenCalled()
    })

    it("reloads a cart whose reload failed before it shows the payment form", async () => {
        const { cart, delivery, loadCart, payment } = await openCheckout()
        loadCart.mockResolvedValueOnce(undefined)

        delivery.selectedOptionId.value = "so_a"
        await showsFormFor(payment, "secret_25")

        expect(cart.value?.total).toBe(25)
    })

    it("sends a shopper whose card was charged to the return page when the order could not be placed", async () => {
        const { errorMessage, payment } = await openReadyToPay()
        completeEndpoint.mockImplementationOnce(() => {
            throw createError({ statusCode: 502, statusMessage: "api.generic" })
        })

        await payment.handleSubmit()

        expect(navigateTo).toHaveBeenCalledWith(PAID_RETURN_URL, { external: true })
        expect(errorMessage.value).toBeNull()
    })

    it.each([[true, 1], [false, 0]])("starts again when the browser brings back the page as it was left (%s)", async (persisted, reloads) => {
        await openCheckout()

        window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted }))

        expect(reloadNuxtApp).toHaveBeenCalledTimes(reloads)
    })

    it("opens the order paid by credit on a second try when the first response was lost", async () => {
        const { errorMessage, loadCart, payment } = await openCheckout({
            cartOverrides: { total: 0, credit_line_total: 25, shipping_methods: [{ shipping_option_id: "so_a" }] }
        })
        completeEndpoint.mockImplementationOnce(() => {
            throw createError({ statusCode: 502, statusMessage: "api.generic" })
        })

        await payment.handleSubmit()
        expect(errorMessage.value).toBeTruthy()
        // It would replace the cookie of the cart that is an order by now.
        expect(loadCart).not.toHaveBeenCalled()

        await payment.handleSubmit()
        expect(completeEndpoint).toHaveBeenLastCalledWith({ cartId: "cart_1" })
        expect(push).toHaveBeenCalledWith(expect.stringContaining("order_1"))
    })

    it("does not place an order as paid by credit when another tab raised the total", async () => {
        const { changeCartElsewhere, errorMessage, payment } = await openCheckout({
            cartOverrides: { total: 0, credit_line_total: 25, shipping_methods: [{ shipping_option_id: "so_a" }] }
        })
        changeCartElsewhere(15)
        completeEndpoint.mockImplementationOnce(() => {
            throw createError({ statusCode: 400, statusMessage: "api.generic" })
        })

        await payment.handleSubmit()

        expect(push).not.toHaveBeenCalled()
        expect(errorMessage.value).toBe("Your cart or payment has changed. Check the total, then pay again.")
        await showsFormFor(payment, "secret_15")
    })

    it("takes no payment for a cart that could not be linked to its signed-in customer", async () => {
        const { assignCustomer, currentStep, customer, errorMessage, payment } = await openReadyToPay()
        expect(assignCustomer).not.toHaveBeenCalled()
        customer.value = { id: "cus_1" }
        assignCustomer.mockRejectedValueOnce(new Error("lock timeout"))

        await payment.handleSubmit()
        expect(errorMessage.value).toBeTruthy()
        expect(confirmPayment).not.toHaveBeenCalled()

        currentStep.value = "address"
        await nextTick()
        currentStep.value = "payment"
        await showsFormFor(payment, "secret_25")
        await payment.handleSubmit()

        expect(assignCustomer).toHaveBeenLastCalledWith("cus_1")
        expect(completeEndpoint).toHaveBeenCalledTimes(1)
    })

    it("shows Stripe's message and places no order when the card is declined", async () => {
        const { payment, errorMessage } = await openReadyToPay()
        confirmPayment.mockResolvedValue({ error: { code: "card_declined", message: "Your card was declined." } })

        await payment.handleSubmit()

        expect(errorMessage.value).toBe("Your card was declined.")
        expect(completeEndpoint).not.toHaveBeenCalled()
    })

    it("places an order that credit pays for without a card payment", async () => {
        const { delivery, payment } = await openCheckout({
            cartOverrides: { total: 0, credit_line_total: 25, shipping_methods: [{ shipping_option_id: "so_a" }] }
        })

        await payment.handleSubmit()

        expect(delivery.selectedOptionId.value).toBe("so_a")
        expect(paymentIntentEndpoint).not.toHaveBeenCalled()
        expect(confirmPayment).not.toHaveBeenCalled()
        expect(completeEndpoint).toHaveBeenCalledTimes(1)
    })

    it("loads the delivery options again for another address, and puts back a method Medusa took off", async () => {
        const { payment, cart, currentStep } = await openReadyToPay()

        currentStep.value = "address"
        await nextTick()
        cart.value = {
            ...cart.value,
            shipping_methods: [],
            shipping_address: { country_code: "de", city: "Berlin", postal_code: "10117" }
        } as unknown as CartDTO
        currentStep.value = "payment"
        await showsFormFor(payment, "secret_25")

        expect(shippingOptionsEndpoint).toHaveBeenCalledTimes(2)
        expect(shippingMethodsEndpoint).toHaveBeenCalledTimes(2)
    })

    it("forgets the choices of a cart that lost its address, but not when the shopper leaves with an order", async () => {
        const { cart, delivery, payment, storeCredit } = await openReadyToPay()

        payment.stop()
        await nextTick()
        expect([payment.clientSecret.value, delivery.selectedOptionId.value]).toEqual([null, "so_a"])

        await payment.start()
        cart.value = null
        await nextTick()
        expect(delivery.selectedOptionId.value).toBeNull()
        expect(storeCredit.reset).toHaveBeenCalledTimes(1)
    })
})
