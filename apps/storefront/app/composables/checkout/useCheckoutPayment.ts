import { loadStripe } from "@stripe/stripe-js/pure"

import type { ShippingOption } from "@/types/interfaces"
import type { CartDTO } from "@medusajs/types"
import type { Stripe, StripeElements, StripeLinkAuthenticationElement, StripePaymentElement } from "@stripe/stripe-js"
import type { ComputedRef, Ref, ShallowRef } from "vue"
import type { CheckoutCart, CheckoutStep, CompleteCartPayload, CreatePaymentIntentPayload } from "~/types/checkout"

import { formatPrice } from "@/utils/formatPrice"
import { getStoreCreditTotal, isCartPaidByCredit } from "~/utils/cartCredits"
import { getCheckoutErrorMessage } from "~/utils/checkoutValidation"
import { getCartDeliveryNeeds, isEmailDeliveryOption } from "~~/shared/shipping"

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
    isAuthenticated: Ref<boolean>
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
    // Every option for the cart's address. Gift cards get the email delivery option on their own profile,
    // added automatically; the customer picks from the rest, and only when the cart has items to ship.
    const loadedShippingOptions = shallowRef<ShippingOption[]>([])
    const deliveryNeeds = computed(() => getCartDeliveryNeeds(options.checkoutCart.value?.items))
    const shippingOptions = computed<ShippingOption[]>(() =>
        deliveryNeeds.value.needsShipping ? loadedShippingOptions.value.filter((option) => !isEmailDeliveryOption(option)) : []
    )
    const emailDeliveryOption = computed<ShippingOption | null>(() =>
        deliveryNeeds.value.hasGiftCards ? (loadedShippingOptions.value.find(isEmailDeliveryOption) ?? null) : null
    )
    const isEmailDeliveryMissing = computed<boolean>(
        () => deliveryNeeds.value.hasGiftCards && loadedShippingOptions.value.length > 0 && !emailDeliveryOption.value
    )
    const hasShippingOptions = computed<boolean>(() => loadedShippingOptions.value.length > 0)
    const selectedShippingOptionId = shallowRef<string | null>(null)
    // Every shipping method the cart needs is chosen: the picked one for items to ship, email for gift cards.
    const isShippingReady = computed<boolean>(
        () =>
            (!deliveryNeeds.value.needsShipping || Boolean(selectedShippingOptionId.value)) &&
            (!deliveryNeeds.value.hasGiftCards || Boolean(emailDeliveryOption.value))
    )
    const shippingOptionIds = computed<string[]>(() =>
        [deliveryNeeds.value.needsShipping ? selectedShippingOptionId.value : null, emailDeliveryOption.value?.id ?? null].filter(
            (id): id is string => Boolean(id)
        )
    )
    // Gift cards and store credit that pay for the whole order (shipping included) leave nothing to pay by
    // card: the cart is completed without a Stripe payment.
    const isPaymentRequired = computed<boolean>(() => !isCartPaidByCredit(options.checkoutCart.value))
    // Store credit, for signed-in customers with a balance in the cart's currency. The balance is the
    // account's, which goes down only when an order is placed.
    const storeCreditBalance = shallowRef<number>(0)
    const useStoreCredit = shallowRef<boolean>(false)
    const appliedStoreCredit = computed<number>(() => getStoreCreditTotal(options.checkoutCart.value))
    let storeCreditCurrency = ""
    let lastStoreCreditBasis = ""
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
        return `${options.cartFingerprint.value}|${shippingOptionIds.value.join(",")}`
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

    // Takes down the Stripe elements, for an order the gift cards pay for. They are mounted again if a
    // payment is needed later.
    function releasePaymentElements(): void {
        clientSecretValue.value = null
        paymentElement?.destroy()
        linkAuthElement?.destroy()
        paymentElement = null
        linkAuthElement = null
        elements = null
    }

    function clearPaymentState(): void {
        clientSecretValue.value = null
        lastPaymentSignature.value = ""
        lastAppliedShippingContext.value = ""
        lastStoreCreditBasis = ""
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

        paymentElement?.destroy()
        linkAuthElement?.destroy()
        paymentElement = null
        linkAuthElement = null
        elements = null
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
            options.errorMessage.value = "Could not load shipping options"
        } finally {
            if (shippingOptionsRequestCartId === cartId) {
                shippingOptionsRequest = null
                shippingOptionsRequestCartId = ""
                isShippingLoading.value = false
            }
        }
    }

    async function updateShippingOption(): Promise<void> {
        if (!isCheckoutActive.value || !options.checkoutCart.value?.id || !isShippingReady.value) {
            return
        }

        const cartId = options.checkoutCart.value.id
        const optionIds = shippingOptionIds.value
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

    async function loadStoreCredit(): Promise<void> {
        const currency = options.currencyCode.value.toLowerCase()

        if (!options.isAuthenticated.value) {
            storeCreditBalance.value = 0
            storeCreditCurrency = ""
            return
        }

        if (currency === storeCreditCurrency) {
            return
        }

        try {
            const data = await $fetch<{ balance: number }>("/api/account/store-credit", {
                credentials: "include",
                query: { currency_code: currency }
            })
            storeCreditBalance.value = data.balance
            storeCreditCurrency = currency
            // Store credit already on the cart, from an earlier visit, stays chosen.
            useStoreCredit.value = appliedStoreCredit.value > 0
        } catch (error) {
            console.error("Failed to load store credit:", error)
            storeCreditBalance.value = 0
        }
    }

    // Puts store credit on the cart or takes it off, to match the customer's choice. The amount is set from
    // the cart total, so it is worked out again whenever the total before credit changes (items, shipping).
    async function syncStoreCredit(): Promise<void> {
        const currentCart = options.checkoutCart.value

        if (!isCheckoutActive.value || !currentCart?.id) {
            return
        }

        const wanted = useStoreCredit.value && storeCreditBalance.value > 0

        if (!wanted && appliedStoreCredit.value <= 0) {
            lastStoreCreditBasis = ""
            return
        }

        // Applying credit lowers the total and raises the credit total by the same amount, so their sum
        // stays put while the cart itself does not change.
        const totalBeforeCredit = Number(currentCart.total || 0) + Number(currentCart.credit_line_total || 0)
        const basis = `${currentCart.id}|${wanted}|${totalBeforeCredit}`

        if (basis === lastStoreCreditBasis) {
            return
        }

        await $fetch("/api/cart/store-credit", {
            method: "POST",
            credentials: "include",
            body: { cartId: currentCart.id, use: wanted }
        })
        await options.cartStore.loadCart()
        lastStoreCreditBasis = basis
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
        if (!isCheckoutActive.value || !options.checkoutCart.value?.id || !isShippingReady.value) {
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
            options.errorMessage.value = getCheckoutErrorMessage(error, "Could not initialize payment")
            throw error
        } finally {
            isPaymentInitializing.value = false
        }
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

                if (isShippingReady.value) {
                    // A failure here leaves the cart as it was; payment goes on and the next change retries.
                    await syncStoreCredit().catch((error: unknown) => {
                        console.error("Failed to update store credit:", error)
                        options.errorMessage.value = getCheckoutErrorMessage(error, "Could not apply your store credit")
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
        if (!isPaymentRequired.value) {
            await submitWithoutPayment()
            return
        }

        if (!stripe || !elements || !clientSecretValue.value) {
            return
        }

        isLoading.value = true
        options.errorMessage.value = null

        try {
            let result = await stripe.confirmPayment({ elements, redirect: "if_required" })

            if (result.error?.code === "payment_intent_unexpected_state") {
                await createOrUpdatePaymentIntent()

                if (elements && clientSecretValue.value) {
                    result = await stripe.confirmPayment({ elements, redirect: "if_required" })
                }
            }

            if (result.error) {
                options.errorMessage.value = result.error.message ?? "Payment failed"
                return
            }

            await completeCart()
        } catch (error: unknown) {
            console.error("Checkout submission failed:", error)
            options.errorMessage.value = getCheckoutErrorMessage(error, "Could not complete checkout")
        } finally {
            isLoading.value = false
        }
    }

    // Gift cards or store credit pay for the order. The shipping methods must be on the cart first, since they
    // are part of the total the credit covers; Medusa checks the total again when it completes the cart.
    async function submitWithoutPayment(): Promise<void> {
        isLoading.value = true
        options.errorMessage.value = null

        try {
            await refreshCheckout()

            if (!isShippingReady.value || isPaymentRequired.value) {
                return
            }

            await completeCart()
        } catch (error: unknown) {
            console.error("Checkout submission failed:", error)
            options.errorMessage.value = getCheckoutErrorMessage(error, "Could not complete checkout")
        } finally {
            isLoading.value = false
        }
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
            throw new Error(options.errorMessage.value)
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
        storeCreditBalance,
        useStoreCredit,
        appliedStoreCredit,
        loadStoreCredit,
        shippingOptions,
        hasShippingOptions,
        emailDeliveryOption,
        isEmailDeliveryMissing,
        selectedShippingOptionId,
        resetShippingOptions,
        getShippingOptionLabel,
        initializeStripe,
        clearPaymentState,
        cleanup,
        loadShippingOptions,
        refreshCheckout,
        scheduleRefresh,
        handleSubmit
    }
}
