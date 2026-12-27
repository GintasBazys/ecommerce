import { mockNuxtImport, registerEndpoint } from "@nuxt/test-utils/runtime"
import { createError, readBody } from "h3"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { computed, shallowRef } from "vue"

import type { CartDTO } from "@medusajs/types"
import type { CheckoutCart, CheckoutStep } from "~/types/checkout"

import { useCheckoutDelivery } from "~/composables/checkout/useCheckoutDelivery"
import { useCheckoutPayment } from "~/composables/checkout/useCheckoutPayment"
import { useGuestCheckoutEmailCookie } from "~/composables/checkout/useOrderCompletion"

const { confirmPayment, createElements, retrievePaymentIntent, push } = vi.hoisted(() => ({
    confirmPayment: vi.fn(),
    createElements: vi.fn(),
    retrievePaymentIntent: vi.fn(),
    push: vi.fn()
}))

vi.mock("@stripe/stripe-js/pure", () => ({
    loadStripe: async () => ({ elements: createElements, confirmPayment, retrievePaymentIntent })
}))
mockNuxtImport("useRouter", (original) => () => ({ ...original(), push }))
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

// The checkout page around the composable, with a cart that Medusa changes as the options are applied. The payment
// secret follows the cart's total, as Medusa makes a new payment for a new total.
async function setup(cartOverrides: Record<string, unknown> = {}) {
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
    const cartStore = { loadCart: vi.fn(async () => { cart.value = serverCart as unknown as CartDTO }) }

    shippingOptionsEndpoint.mockReturnValue(OPTIONS)
    shippingMethodsEndpoint.mockImplementation(({ option_id }: { option_id: string }) => {
        serverCart = { ...serverCart, total: option_id === "so_a" ? 25 : 30, shipping_methods: [{ shipping_option_id: option_id }] }
        return {}
    })
    paymentIntentEndpoint.mockImplementation(() => ({ clientSecret: `secret_${serverCart.total}` }))
    completeEndpoint.mockReturnValue({ order: { id: "order_1" } })

    const checkoutCart = computed(() => cart.value as unknown as CheckoutCart)
    const addressCompleted = computed(() => true)
    const delivery = useCheckoutDelivery({
        cartStore: cartStore as unknown as ReturnType<typeof useCartStore>,
        checkoutCart,
        addressCompleted,
        currencyCode: computed(() => "eur"),
        errorMessage
    })
    const payment = useCheckoutPayment({
        checkoutCart,
        currentStep,
        addressCompleted,
        cartFingerprint: computed(() => `${cart.value?.id}|${cart.value?.total}`),
        errorMessage,
        delivery,
        storeCredit: { load: vi.fn(async () => {}), sync: vi.fn(async () => {}), reset: vi.fn() }
    })
    await payment.initializeStripe()

    return { cart, currentStep, delivery, errorMessage, payment }
}

// A shopper who picked option A and sees its payment form.
async function setupReadyToPay() {
    const checkout = await setup()
    checkout.delivery.selectedOptionId.value = "so_a"
    await checkout.payment.preparePaymentStep()
    return checkout
}

describe("useCheckoutPayment", () => {
    beforeEach(() => {
        vi.clearAllMocks()
        vi.spyOn(console, "error").mockImplementation(() => {})
        openPaymentStep()
        createElements.mockImplementation(() => ({
            create: () => ({ mount: vi.fn(), destroy: vi.fn() }),
            fetchUpdates: vi.fn(async () => {})
        }))
        confirmPayment.mockResolvedValue({ paymentIntent: { status: "succeeded" } })
    })

    afterEach(() => {
        document.body.innerHTML = ""
    })

    it("puts the delivery option on the cart, shows the payment form and places the order", async () => {
        const { payment } = await setupReadyToPay()
        const guestEmailCookie = useGuestCheckoutEmailCookie()
        guestEmailCookie.value = "guest@example.test"

        expect(shippingMethodsEndpoint).toHaveBeenCalledWith({ cart_id: "cart_1", option_id: "so_a" })
        expect(secrets()).toEqual(["secret_25"])
        expect(payment.clientSecretValue.value).toBe("secret_25")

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
        const { delivery, errorMessage } = await setup()
        shippingOptionsEndpoint.mockImplementationOnce(() => {
            throw createError({ statusCode: 502, statusMessage: "api.generic" })
        })

        await delivery.load()
        expect(errorMessage.value).toBeTruthy()
        expect([delivery.isLoading.value, delivery.choosableOptions.value]).toEqual([false, []])

        await delivery.load()
        expect(delivery.choosableOptions.value.map(({ id }) => id)).toEqual(["so_a", "so_b"])
    })

    it("mounts a new payment form when the total, and so the payment, changes", async () => {
        const { delivery, payment } = await setupReadyToPay()

        delivery.selectedOptionId.value = "so_b"
        await payment.preparePaymentStep()

        expect(secrets()).toEqual(["secret_25", "secret_30"])
        expect(payment.clientSecretValue.value).toBe("secret_30")
    })

    it("mounts the payment form again after the step was closed", async () => {
        const { payment, currentStep } = await setupReadyToPay()

        currentStep.value = "address"
        payment.leavePaymentStep()
        expect(payment.clientSecretValue.value).toBeNull()

        currentStep.value = "payment"
        await payment.preparePaymentStep()

        expect(secrets()).toEqual(["secret_25", "secret_25"])
        expect(payment.clientSecretValue.value).toBe("secret_25")
    })

    it("does not show a payment form that finished loading after the step was closed", async () => {
        const { delivery, payment } = await setup()
        delivery.selectedOptionId.value = "so_a"
        paymentIntentEndpoint.mockImplementation(() => {
            document.body.innerHTML = ""
            return { clientSecret: "secret_25" }
        })

        await payment.preparePaymentStep()

        expect(createElements).not.toHaveBeenCalled()
        expect(payment.clientSecretValue.value).toBeNull()
    })

    it("applies an option chosen while another one is still being prepared", async () => {
        const { delivery, payment } = await setup()
        delivery.selectedOptionId.value = "so_a"
        paymentIntentEndpoint.mockImplementationOnce(() => {
            delivery.selectedOptionId.value = "so_b"
            payment.scheduleRefresh()
            return { clientSecret: "secret_25" }
        })

        await payment.preparePaymentStep()
        expect(payment.isPaymentInitializing.value).toBe(true)
        await vi.waitFor(() => expect(payment.isPaymentInitializing.value).toBe(false))

        expect(shippingMethodsEndpoint.mock.calls.map(([body]) => body.option_id)).toEqual(["so_a", "so_b"])
        expect(payment.clientSecretValue.value).toBe("secret_30")
    })

    it("puts a choice made just before paying on the cart before charging", async () => {
        const { delivery, payment } = await setupReadyToPay()
        confirmPayment.mockImplementation(async () => {
            expect(shippingMethodsEndpoint).toHaveBeenLastCalledWith({ cart_id: "cart_1", option_id: "so_b" })
            return { paymentIntent: { status: "succeeded" } }
        })

        delivery.selectedOptionId.value = "so_b"
        payment.scheduleRefresh()
        await payment.handleSubmit()

        expect(payment.clientSecretValue.value).toBe("secret_30")
        expect(completeEndpoint).toHaveBeenCalledTimes(1)
    })

    it("places the order, without charging again, when an earlier try already paid", async () => {
        const { payment } = await setupReadyToPay()
        completeEndpoint.mockImplementationOnce(() => {
            throw createError({ statusCode: 502, statusMessage: "api.generic" })
        })
        await payment.handleSubmit()
        expect(push).not.toHaveBeenCalled()

        confirmPayment.mockResolvedValue({ error: { code: "payment_intent_unexpected_state" } })
        retrievePaymentIntent.mockResolvedValue({ paymentIntent: { status: "succeeded" } })
        await payment.handleSubmit()

        expect(retrievePaymentIntent).toHaveBeenCalledWith("secret_25")
        expect(confirmPayment).toHaveBeenCalledTimes(2)
        expect(completeEndpoint).toHaveBeenCalledTimes(2)
        expect(push).toHaveBeenCalledTimes(1)
    })

    it("shows Stripe's message and places no order when the card is declined", async () => {
        const { payment, errorMessage } = await setupReadyToPay()
        confirmPayment.mockResolvedValue({ error: { code: "card_declined", message: "Your card was declined." } })

        await payment.handleSubmit()

        expect(errorMessage.value).toBe("Your card was declined.")
        expect(completeEndpoint).not.toHaveBeenCalled()
    })

    it("places an order that credit pays for without a card payment", async () => {
        const { delivery, payment } = await setup({ total: 0, credit_line_total: 25, shipping_methods: [{ shipping_option_id: "so_a" }] })

        await payment.preparePaymentStep()
        await payment.handleSubmit()

        expect(delivery.selectedOptionId.value).toBe("so_a")
        expect(paymentIntentEndpoint).not.toHaveBeenCalled()
        expect(confirmPayment).not.toHaveBeenCalled()
        expect(completeEndpoint).toHaveBeenCalledTimes(1)
    })

    it("loads the delivery options again for another address, and puts back a method Medusa took off", async () => {
        const { delivery, payment, cart } = await setupReadyToPay()
        await delivery.load()
        expect(shippingOptionsEndpoint).toHaveBeenCalledTimes(1)

        cart.value = {
            ...cart.value,
            shipping_methods: [],
            shipping_address: { country_code: "de", city: "Berlin", postal_code: "10117" }
        } as unknown as CartDTO
        await payment.preparePaymentStep()

        expect(shippingOptionsEndpoint).toHaveBeenCalledTimes(2)
        expect(shippingMethodsEndpoint).toHaveBeenCalledTimes(2)
    })
})
