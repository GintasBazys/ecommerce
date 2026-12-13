import { loadStripe } from "@stripe/stripe-js/pure"

import type { ShippingOption } from "@/types/interfaces"
import type { CartDTO } from "@medusajs/types"
import type { Stripe, StripeElements, StripeLinkAuthenticationElement, StripePaymentElement } from "@stripe/stripe-js"
import type { ComputedRef, Ref, ShallowRef } from "vue"
import type { CheckoutStoreCredit } from "~/composables/checkout/useCheckoutStoreCredit"
import type { CheckoutCart, CheckoutStep, CompleteCartPayload, CreatePaymentIntentPayload } from "~/types/checkout"
import type { CartDelivery } from "~~/shared/shipping"

import { formatPrice } from "@/utils/formatPrice"
import { isCartPaidByCredit } from "~/utils/cartCredits"
import { getApiErrorMessage } from "~~/shared/api-errors"
import { planCartDelivery } from "~~/shared/shipping"

type CartStore = ReturnType<typeof useCartStore>
type ShippingOptionsPayload = ShippingOption[] | { shipping_options?: ShippingOption[] }

export function useCheckoutPayment(options: {
    cartStore: CartStore
    cart: Ref<CartDTO | null | undefined>
    checkoutCart: ComputedRef<CheckoutCart | null>
    currentStep: ShallowRef<CheckoutStep>
    addressCompleted: ComputedRef<boolean>
    cartFingerprint: ComputedRef<string>
    currencyCode: ComputedRef<string>
    errorMessage: ShallowRef<string | null>
    guestCheckoutEmailCookie: Ref<string | null>
    hasExplicitGuestIdentity: ShallowRef<boolean>
    storeCredit: Pick<CheckoutStoreCredit, "load" | "sync" | "reset">
}) {
    const config = useRuntimeConfig()
    const router = useRouter()
    const isLoading = shallowRef<boolean>(false)
    const isRedirectingToOrder = shallowRef<boolean>(false)
    const isShippingLoading = shallowRef<boolean>(true)
    const isPaymentInitializing = shallowRef<boolean>(false)
    const isCheckoutActive = shallowRef<boolean>(true)
    const isCheckoutReady = shallowRef<boolean>(false)
    const clientSecretValue = shallowRef<string | null>(null)
    // Every option for the cart's address, email delivery for gift cards included (shared/shipping.ts).
    const loadedShippingOptions = shallowRef<ShippingOption[]>([])
    const selectedShippingOptionId = shallowRef<string | null>(null)
    const delivery = computed<CartDelivery<ShippingOption>>(() =>
        planCartDelivery(options.checkoutCart.value?.items, loadedShippingOptions.value, selectedShippingOptionId.value)
    )
    const shippingOptions = computed<ShippingOption[]>(() => delivery.value.choosableOptions)
    const emailDeliveryLabel = computed<string | null>(() =>
        delivery.value.emailDeliveryOption ? getShippingOptionLabel(delivery.value.emailDeliveryOption) : null
    )
    const isEmailDeliveryMissing = computed<boolean>(() => delivery.value.isEmailDeliveryMissing)
    // Gift cards and store credit that pay for the whole order (shipping included) leave nothing to pay by
    // card: the cart is completed without a Stripe payment.
    const isPaymentRequired = computed<boolean>(() => !isCartPaidByCredit(options.checkoutCart.value))
    const lastPaymentSignature = shallowRef<string>("")
    const lastAppliedShippingContext = shallowRef<string>("")

    let stripe: Stripe | null = null
    let elements: StripeElements | null = null
    let paymentElement: StripePaymentElement | null = null
    let linkAuthElement: StripeLinkAuthenticationElement | null = null
    let debounceTimer: ReturnType<typeof setTimeout> | null = null
    let shippingOptionsRequest: Promise<void> | null = null
    let shippingOptionsRequestCartId = ""
    let shippingMethodRequest: Promise<void> | null = null
    let shippingMethodRequestContext = ""
    let paymentIntentRequest: Promise<void> | null = null
    let paymentIntentRequestSignature = ""
    let refreshCheckoutRequest: Promise<void> | null = null

    function getShippingOptionLabel(option: ShippingOption): string {
        const amount = option.calculated_price
            ? option.calculated_price.calculated_amount
            : option.prices.length
              ? option.prices[0]!.amount
              : null

        return `${option.name} - ${amount != null ? formatPrice(amount, options.currencyCode.value) : "Free"}`
    }

    async function initializeStripe(): Promise<void> {
        stripe = await loadStripe(String(config.public.STRIPE_PUBLIC_KEY))

        if (!stripe) {
            options.errorMessage.value = "Payment system unavailable. Please refresh the page."
            throw new Error("Stripe failed to initialize: Stripe.js not loaded")
        }
    }

    function getPaymentSignature(): string {
        return `${options.cartFingerprint.value}|${delivery.value.optionIds.join(",")}`
    }

    // The option the customer picked before, of the ones they can pick (not email delivery).
    function getPersistedShippingOptionId(currentCart: CheckoutCart | null): string | null {
        const choosableIds = new Set(shippingOptions.value.map((option) => option.id))
        return currentCart?.shipping_methods?.find((method) => method.shipping_option_id && choosableIds.has(method.shipping_option_id))?.shipping_option_id ?? null
    }

    function resetShippingOptions(): void {
        loadedShippingOptions.value = []
        selectedShippingOptionId.value = null
    }

    // Takes down the Stripe elements, also for an order gift cards or store credit pay for. They are
    // mounted again if a payment is needed later.
    function releasePaymentElements(): void {
        clientSecretValue.value = null
        paymentElement?.destroy()
        linkAuthElement?.destroy()
        paymentElement = null
        linkAuthElement = null
        elements = null
    }

    function clearPaymentState(): void {
        lastPaymentSignature.value = ""
        lastAppliedShippingContext.value = ""
        options.storeCredit.reset()
        shippingOptionsRequest = null
        shippingOptionsRequestCartId = ""
        shippingMethodRequest = null
        shippingMethodRequestContext = ""
        paymentIntentRequest = null
        paymentIntentRequestSignature = ""
        refreshCheckoutRequest = null

        if (debounceTimer) {
            clearTimeout(debounceTimer)
        }

        releasePaymentElements()
    }

    function cleanup(): void {
        isCheckoutActive.value = false
        clearPaymentState()
    }

    async function loadShippingOptions(): Promise<void> {
        if (!isCheckoutActive.value || !options.checkoutCart.value?.id || !options.addressCompleted.value) {
            return
        }

        const cartId = options.checkoutCart.value.id

        if (shippingOptionsRequest && shippingOptionsRequestCartId === cartId) {
            await shippingOptionsRequest
            return
        }

        isShippingLoading.value = true
        shippingOptionsRequestCartId = cartId
        shippingOptionsRequest = fetchShippingOptions(cartId)
        await shippingOptionsRequest
    }

    async function fetchShippingOptions(cartId: string): Promise<void> {
        try {
            const data = await $fetch<ShippingOptionsPayload>("/api/orders/shipping-options", {
                method: "POST",
                credentials: "include",
                body: { cart_id: cartId }
            })

            const nextOptions = Array.isArray(data) ? data : (data.shipping_options ?? [])

            if (options.checkoutCart.value?.id !== cartId) {
                return
            }

            loadedShippingOptions.value = nextOptions
            const choosableOptions = shippingOptions.value
            const persistedShippingOptionId = getPersistedShippingOptionId(options.checkoutCart.value)
            const nextSelectedShippingOptionId = choosableOptions.some((option) => option.id === selectedShippingOptionId.value)
                ? selectedShippingOptionId.value
                : persistedShippingOptionId

            selectedShippingOptionId.value = choosableOptions.some((option) => option.id === nextSelectedShippingOptionId)
                ? nextSelectedShippingOptionId
                : null
        } catch (error) {
            console.error("Failed to load shipping options:", error)
            options.errorMessage.value = getApiErrorMessage(error, "Could not load delivery options. Please try again.")
        } finally {
            if (shippingOptionsRequestCartId === cartId) {
                shippingOptionsRequest = null
                shippingOptionsRequestCartId = ""
                isShippingLoading.value = false
            }
        }
    }

    async function updateShippingOption(): Promise<void> {
        if (!isCheckoutActive.value || !options.checkoutCart.value?.id || !delivery.value.isReady) {
            return
        }

        const cartId = options.checkoutCart.value.id
        const optionIds = delivery.value.optionIds
        const context = `${cartId}|${optionIds.join(",")}`
        if (context === lastAppliedShippingContext.value) {
            return
        }

        if (shippingMethodRequest && shippingMethodRequestContext === context) {
            await shippingMethodRequest
            return
        }

        shippingMethodRequestContext = context
        shippingMethodRequest = (async () => {
            // A new method replaces the cart's method on the same shipping profile only, so the picked
            // option and email delivery sit side by side. Options already on the cart are not sent again.
            const appliedIds = new Set((options.checkoutCart.value?.shipping_methods ?? []).map((method) => method.shipping_option_id))

            for (const optionId of optionIds.filter((id) => !appliedIds.has(id))) {
                await $fetch("/api/orders/shipping-methods", {
                    method: "POST",
                    credentials: "include",
                    body: { cart_id: cartId, option_id: optionId }
                })
            }

            lastAppliedShippingContext.value = context
            await options.cartStore.loadCart()
        })()

        try {
            await shippingMethodRequest
        } finally {
            if (shippingMethodRequestContext === context) {
                shippingMethodRequest = null
                shippingMethodRequestContext = ""
            }
        }
    }

    async function ensureElements(secret: string): Promise<void> {
        if (!isCheckoutActive.value || !stripe) {
            return
        }

        await nextTick()

        if (!document.getElementById("link-authentication-element") || !document.getElementById("payment-element")) {
            return
        }

        if (!elements) {
            mountElements(secret)
            return
        }

        if (clientSecretValue.value === secret) {
            await elements.fetchUpdates().catch(() => {})
            return
        }

        paymentElement?.destroy()
        linkAuthElement?.destroy()
        mountElements(secret)
    }

    function mountElements(secret: string): void {
        if (!stripe) {
            return
        }

        elements = stripe.elements({ clientSecret: secret })
        linkAuthElement = elements.create("linkAuthentication")
        paymentElement = elements.create("payment")
        linkAuthElement.mount("#link-authentication-element")
        paymentElement.mount("#payment-element")
    }

    async function createOrUpdatePaymentIntent(): Promise<void> {
        if (!isCheckoutActive.value || !options.checkoutCart.value?.id || !delivery.value.isReady) {
            return
        }

        const signature = getPaymentSignature()
        if (paymentIntentRequest && paymentIntentRequestSignature === signature) {
            await paymentIntentRequest
            return
        }

        paymentIntentRequestSignature = signature
        paymentIntentRequest = fetchPaymentIntent()

        try {
            await paymentIntentRequest
        } finally {
            if (paymentIntentRequestSignature === signature) {
                paymentIntentRequest = null
                paymentIntentRequestSignature = ""
            }
        }
    }

    async function fetchPaymentIntent(): Promise<void> {
        isPaymentInitializing.value = true

        try {
            const payload = await $fetch<CreatePaymentIntentPayload>("/api/orders/create-payment-intent", {
                method: "POST",
                credentials: "include",
                body: { cartId: options.checkoutCart.value?.id, shippingOptionId: selectedShippingOptionId.value }
            })

            const secret = payload.clientSecret ?? payload.client_secret

            if (!secret) {
                options.errorMessage.value = "Payment initialization failed. Please try again."
                console.error("Payment intent response missing clientSecret:", payload)
                throw new Error("Payment intent response missing clientSecret")
            }

            clientSecretValue.value = secret
            await ensureElements(secret)
        } catch (error) {
            console.error("Failed to create payment intent:", error)
            options.errorMessage.value = getApiErrorMessage(error, "We couldn't load payment options. Please refresh the page to try again.")
            throw error
        } finally {
            isPaymentInitializing.value = false
        }
    }

    // Loads what the payment step offers (the address's shipping options once, the store credit balance),
    // then puts the customer's choices on the cart and prepares the payment.
    async function preparePaymentStep(): Promise<void> {
        await Promise.all([loadedShippingOptions.value.length ? undefined : loadShippingOptions(), options.storeCredit.load()])
        await nextTick()
        await refreshCheckout()
    }

    async function refreshCheckout(): Promise<void> {
        if (!isCheckoutActive.value || options.currentStep.value !== "payment" || !options.addressCompleted.value) {
            return
        }

        if (refreshCheckoutRequest) {
            await refreshCheckoutRequest
            return
        }

        isPaymentInitializing.value = true
        refreshCheckoutRequest = (async () => {
            try {
                await updateShippingOption()

                if (delivery.value.isReady && isCheckoutActive.value) {
                    // A failure here leaves the cart as it was; payment goes on and the next change retries.
                    await options.storeCredit.sync().catch((error: unknown) => {
                        console.error("Failed to update store credit:", error)
                        options.errorMessage.value = getApiErrorMessage(error, "Could not apply your store credit. Please try again.")
                    })
                }

                const signature = getPaymentSignature()

                if (!isPaymentRequired.value) {
                    releasePaymentElements()
                    lastPaymentSignature.value = signature
                } else if (signature !== lastPaymentSignature.value) {
                    await createOrUpdatePaymentIntent()
                    lastPaymentSignature.value = signature
                }
            } finally {
                isPaymentInitializing.value = false
                refreshCheckoutRequest = null
            }
        })()

        await refreshCheckoutRequest
    }

    function scheduleRefresh(): void {
        if (!isCheckoutActive.value || options.currentStep.value !== "payment" || !options.addressCompleted.value) {
            return
        }

        if (debounceTimer) {
            clearTimeout(debounceTimer)
        }

        debounceTimer = setTimeout(refreshCheckout, 350)
    }

    async function handleSubmit(): Promise<void> {
        if (isPaymentRequired.value && (!stripe || !elements || !clientSecretValue.value)) {
            return
        }

        isLoading.value = true
        options.errorMessage.value = null

        try {
            const isPaid = isPaymentRequired.value ? await confirmCardPayment() : await confirmPaidByCredit()

            if (isPaid) {
                await completeCart()
            }
        } catch (error: unknown) {
            console.error("Checkout submission failed:", error)
            options.errorMessage.value = getApiErrorMessage(error, "We couldn't place your order. Please try again.")
        } finally {
            isLoading.value = false
        }
    }

    // False, with Stripe's message shown, when the card payment fails.
    async function confirmCardPayment(): Promise<boolean> {
        if (!stripe || !elements) {
            return false
        }

        let result = await stripe.confirmPayment({ elements, redirect: "if_required" })

        if (result.error?.code === "payment_intent_unexpected_state") {
            await createOrUpdatePaymentIntent()

            if (elements && clientSecretValue.value) {
                result = await stripe.confirmPayment({ elements, redirect: "if_required" })
            }
        }

        if (result.error) {
            options.errorMessage.value = result.error.message ?? "Payment failed"
            return false
        }

        return true
    }

    // Gift cards or store credit pay for the order. The shipping methods must be on the cart first, since they
    // are part of the total the credit covers; Medusa checks the total again when it completes the cart.
    async function confirmPaidByCredit(): Promise<boolean> {
        await refreshCheckout()
        return delivery.value.isReady && !isPaymentRequired.value
    }

    async function completeCart(): Promise<void> {
        const payload = await $fetch<CompleteCartPayload>("/api/cart/complete-cart", {
            method: "POST",
            credentials: "include",
            body: { cartId: options.checkoutCart.value?.id, shippingOptionId: selectedShippingOptionId.value }
        })

        const orderId = payload.order?.id

        if (!orderId) {
            isRedirectingToOrder.value = false
            options.errorMessage.value = "Order was created but confirmation failed. Please check your orders."
            console.error("Cart completion did not return an order id:", payload)
            return
        }

        isRedirectingToOrder.value = true
        options.guestCheckoutEmailCookie.value = null
        options.hasExplicitGuestIdentity.value = false
        await router.push({
            path: "/order-completed",
            // Only the order ID: completing the cart gave this browser access to the order.
            query: { orderId }
        })
        await createNewCart(options.cartStore)
    }

    return {
        isLoading,
        isRedirectingToOrder,
        isShippingLoading,
        isPaymentInitializing,
        isCheckoutActive,
        isCheckoutReady,
        clientSecretValue,
        isPaymentRequired,
        shippingOptions,
        emailDeliveryLabel,
        isEmailDeliveryMissing,
        selectedShippingOptionId,
        resetShippingOptions,
        getShippingOptionLabel,
        initializeStripe,
        clearPaymentState,
        cleanup,
        loadShippingOptions,
        preparePaymentStep,
        scheduleRefresh,
        handleSubmit
    }
}
