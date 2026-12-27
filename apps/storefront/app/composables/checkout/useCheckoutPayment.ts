import { loadStripe } from "@stripe/stripe-js/pure"

import type { ShippingOption } from "@/types/interfaces"
import type { CartDTO } from "@medusajs/types"
import type { Stripe, StripeElements, StripeLinkAuthenticationElement, StripePaymentElement } from "@stripe/stripe-js"
import type { ComputedRef, Ref, ShallowRef } from "vue"
import type { CheckoutStoreCredit } from "~/composables/checkout/useCheckoutStoreCredit"
import type { CheckoutCart, CheckoutStep, CreatePaymentIntentPayload } from "~/types/checkout"
import type { CartDelivery } from "~~/shared/shipping"

import { formatPrice } from "@/utils/formatPrice"
import { useOrderCompletion } from "~/composables/checkout/useOrderCompletion"
import { CustomerFacingError, useApiErrorMessage } from "~/composables/shared/useApiErrorMessage"
import { isCartPaidByCredit } from "~/utils/cartCredits"
import { isPaid } from "~/utils/stripePayment"
import { API_ERROR_MESSAGES } from "~~/shared/api-errors"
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
    const { $api } = useNuxtApp()
    const config = useRuntimeConfig()
    const { placeOrder, openConfirmation } = useOrderCompletion()
    const localePath = useLocalePath()
    const { t, locale } = useNuxtApp().$i18n
    const { apiErrorMessage } = useApiErrorMessage()
    const isLoading = shallowRef<boolean>(false)
    const isRedirectingToOrder = shallowRef<boolean>(false)
    const isShippingLoading = shallowRef<boolean>(true)
    const isRefreshing = shallowRef<boolean>(false)
    const isRefreshScheduled = shallowRef<boolean>(false)
    // The shopper's latest choices are not on the cart yet: paying now could charge for the ones before.
    const isPaymentInitializing = computed<boolean>(() => isRefreshing.value || isRefreshScheduled.value)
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
    // What decides which delivery options there are: another address can have others.
    const shippingOptionsContext = computed<string>(() => {
        const address = options.checkoutCart.value?.shipping_address
        return [options.checkoutCart.value?.id, address?.country_code, address?.province, address?.city, address?.postal_code].join("|")
    })

    let stripe: Stripe | null = null
    let elements: StripeElements | null = null
    let paymentElement: StripePaymentElement | null = null
    let linkAuthElement: StripeLinkAuthenticationElement | null = null
    // The client secret the mounted elements were created with. Stripe cannot change it on existing elements.
    let mountedSecret: string | null = null
    let debounceTimer: ReturnType<typeof setTimeout> | null = null
    let shippingOptionsRequest: Promise<void> | null = null
    let shippingOptionsRequestContext = ""
    let loadedShippingOptionsContext = ""
    let refreshCheckoutRequest: Promise<void> | null = null
    let isRefreshNeededAgain = false

    function getShippingOptionLabel(option: ShippingOption): string {
        const amount = option.calculated_price
            ? option.calculated_price.calculated_amount
            : option.prices.length
              ? option.prices[0]!.amount
              : null

        return `${option.name} - ${amount != null ? formatPrice(amount, options.currencyCode.value) : t("checkout.payment.free")}`
    }

    async function initializeStripe(): Promise<void> {
        stripe = await loadStripe(config.public.stripePublicKey)

        if (!stripe) {
            console.error("Stripe failed to initialize: Stripe.js not loaded")
            throw new CustomerFacingError(t("checkout.payment.stripeUnavailable"))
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
        loadedShippingOptionsContext = ""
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
        mountedSecret = null
    }

    function cancelScheduledRefresh(): void {
        if (debounceTimer) {
            clearTimeout(debounceTimer)
            debounceTimer = null
        }

        isRefreshScheduled.value = false
    }

    // Closing the payment step removes the containers the elements are in, so they are mounted again when it reopens.
    function leavePaymentStep(): void {
        cancelScheduledRefresh()
        lastPaymentSignature.value = ""
        releasePaymentElements()
    }

    function clearPaymentState(): void {
        options.storeCredit.reset()
        shippingOptionsRequest = null
        shippingOptionsRequestContext = ""
        leavePaymentStep()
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
        const context = shippingOptionsContext.value

        if (loadedShippingOptionsContext === context) {
            return
        }

        if (!shippingOptionsRequest || shippingOptionsRequestContext !== context) {
            isShippingLoading.value = true
            shippingOptionsRequestContext = context
            shippingOptionsRequest = fetchShippingOptions(cartId, context)
        }

        await shippingOptionsRequest
    }

    async function fetchShippingOptions(cartId: string, context: string): Promise<void> {
        try {
            const data = await $api<ShippingOptionsPayload>("/api/orders/shipping-options", {
                method: "POST",
                credentials: "include",
                body: { cart_id: cartId }
            })

            const nextOptions = Array.isArray(data) ? data : (data.shipping_options ?? [])

            if (shippingOptionsContext.value !== context) {
                return
            }

            loadedShippingOptions.value = nextOptions
            loadedShippingOptionsContext = context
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
            options.errorMessage.value = apiErrorMessage(error, t("checkout.payment.deliveryFailed"))
        } finally {
            if (shippingOptionsRequestContext === context) {
                shippingOptionsRequest = null
                shippingOptionsRequestContext = ""
                isShippingLoading.value = false
            }
        }
    }

    // Puts the chosen delivery options on the cart. What is missing is read from the cart itself, because Medusa takes
    // off a method that a new address or other items no longer allow.
    async function updateShippingOption(): Promise<void> {
        const currentCart = options.checkoutCart.value

        if (!currentCart?.id || !delivery.value.isReady) {
            return
        }

        // A new method replaces the cart's method on the same shipping profile only, so the picked
        // option and email delivery sit side by side. Options already on the cart are not sent again.
        const appliedIds = new Set((currentCart.shipping_methods ?? []).map((method) => method.shipping_option_id))
        const missingIds = delivery.value.optionIds.filter((id) => !appliedIds.has(id))

        if (!missingIds.length) {
            return
        }

        for (const optionId of missingIds) {
            await $api("/api/orders/shipping-methods", {
                method: "POST",
                credentials: "include",
                body: { cart_id: currentCart.id, option_id: optionId }
            })
        }

        await options.cartStore.loadCart()
    }

    // Shows the payment form for this client secret. False when the payment step is not open.
    async function ensureElements(secret: string): Promise<boolean> {
        await nextTick()

        if (
            !isCheckoutActive.value ||
            !stripe ||
            !document.getElementById("link-authentication-element") ||
            !document.getElementById("payment-element")
        ) {
            return false
        }

        if (elements && mountedSecret === secret) {
            await elements.fetchUpdates().catch(() => {})
            return true
        }

        releasePaymentElements()
        mountElements(secret)
        clientSecretValue.value = secret
        return true
    }

    function mountElements(secret: string): void {
        if (!stripe) {
            return
        }

        // Stripe shows its payment form and card errors in the page's language.
        elements = stripe.elements({ clientSecret: secret, locale: locale.value })
        linkAuthElement = elements.create("linkAuthentication")
        paymentElement = elements.create("payment")
        linkAuthElement.mount("#link-authentication-element")
        paymentElement.mount("#payment-element")
        mountedSecret = secret
    }

    // Prepares the card payment for the cart as it is now. False when the payment step closed meanwhile.
    async function preparePayment(): Promise<boolean> {
        try {
            const payload = await $api<CreatePaymentIntentPayload>("/api/orders/create-payment-intent", {
                method: "POST",
                credentials: "include",
                body: { cartId: options.checkoutCart.value?.id }
            })

            const secret = payload.clientSecret ?? payload.client_secret

            if (!secret) {
                console.error("Payment intent response missing clientSecret:", payload)
                throw new CustomerFacingError(t("checkout.payment.initFailed"))
            }

            return await ensureElements(secret)
        } catch (error) {
            console.error("Failed to create payment intent:", error)
            options.errorMessage.value = apiErrorMessage(error, t("checkout.payment.optionsFailed"))
            throw error
        }
    }

    // Loads what the payment step offers (the delivery options for the address, the store credit balance),
    // then puts the customer's choices on the cart and prepares the payment.
    async function preparePaymentStep(): Promise<void> {
        await Promise.all([loadShippingOptions(), options.storeCredit.load()])
        await nextTick()
        await refreshAndReport()
    }

    function canRefresh(): boolean {
        return isCheckoutActive.value && options.currentStep.value === "payment" && options.addressCompleted.value
    }

    // Puts the customer's choices on the cart and prepares the payment for the new total. A choice made while this runs
    // is picked up by another round, so when it resolves the cart has the latest ones.
    async function refreshCheckout(): Promise<void> {
        cancelScheduledRefresh()

        if (!canRefresh()) {
            return
        }

        if (refreshCheckoutRequest) {
            isRefreshNeededAgain = true
            await refreshCheckoutRequest
            return
        }

        isRefreshing.value = true
        refreshCheckoutRequest = (async () => {
            try {
                do {
                    isRefreshNeededAgain = false
                    await applyChoices()
                } while (isRefreshNeededAgain && canRefresh())
            } finally {
                isRefreshing.value = false
                refreshCheckoutRequest = null
            }
        })()

        await refreshCheckoutRequest
    }

    async function applyChoices(): Promise<void> {
        await updateShippingOption()

        if (!delivery.value.isReady) {
            return
        }

        // A failure here leaves the order without the credit; payment goes on with what the cart shows.
        await options.storeCredit.sync().catch((error: unknown) => {
            console.error("Failed to update store credit:", error)
            options.errorMessage.value = apiErrorMessage(error, t("checkout.payment.storeCreditFailed"))
        })

        const signature = getPaymentSignature()

        if (!isPaymentRequired.value) {
            releasePaymentElements()
            lastPaymentSignature.value = signature
        } else if (signature !== lastPaymentSignature.value && (await preparePayment())) {
            lastPaymentSignature.value = signature
        }
    }

    // A failed payment preparation already shows its own message; other failures get the general one.
    async function refreshAndReport(): Promise<void> {
        try {
            await refreshCheckout()
        } catch (error: unknown) {
            console.error("Failed to refresh checkout:", error)
            options.errorMessage.value ??= apiErrorMessage(error, t("checkout.payment.optionsFailed"))
        }
    }

    function scheduleRefresh(): void {
        if (!canRefresh()) {
            return
        }

        cancelScheduledRefresh()
        isRefreshScheduled.value = true
        debounceTimer = setTimeout(refreshAndReport, 350)
    }

    async function handleSubmit(): Promise<void> {
        if (isLoading.value) {
            return
        }

        isLoading.value = true
        options.errorMessage.value = null

        try {
            // A choice made just before the click must be on the cart before anything is charged.
            await refreshCheckout()

            if (!delivery.value.isReady) {
                return
            }

            // With nothing to pay, gift cards or store credit cover the order and there is no card to confirm.
            if (!isPaymentRequired.value || (await confirmCardPayment())) {
                await completeCart()
            }
        } catch (error: unknown) {
            console.error("Checkout submission failed:", error)
            options.errorMessage.value = apiErrorMessage(error, t("checkout.payment.placeFailed"))
        } finally {
            isLoading.value = false
        }
    }

    // False, with Stripe's message shown, when the card payment fails.
    async function confirmCardPayment(): Promise<boolean> {
        if (!stripe || !elements || !mountedSecret) {
            return false
        }

        const confirmParams = { return_url: getReturnUrl() }
        let result = await stripe.confirmPayment({ elements, confirmParams, redirect: "if_required" })

        if (result.error?.code === "payment_intent_unexpected_state") {
            // An earlier try can have paid without the order being placed (a lost response): place it now.
            if (await isAlreadyPaid(mountedSecret)) {
                return true
            }

            if (!(await preparePayment()) || !elements) {
                return false
            }

            result = await stripe.confirmPayment({ elements, confirmParams, redirect: "if_required" })
        }

        if (result.error) {
            options.errorMessage.value = result.error.message ?? t(API_ERROR_MESSAGES.paymentDeclined)
            return false
        }

        return true
    }

    // Payment methods that open another site, such as a bank's, send the shopper back here instead of resolving. The cart
    // is named because the shopper can have another one by then (pages/payment-return.vue).
    function getReturnUrl(): string {
        return new URL(localePath({ path: "/payment-return", query: { cart: options.checkoutCart.value?.id } }), window.location.origin).href
    }

    async function isAlreadyPaid(secret: string): Promise<boolean> {
        return isPaid((await stripe?.retrievePaymentIntent(secret))?.paymentIntent?.status)
    }

    async function completeCart(): Promise<void> {
        const orderId = await placeOrder(options.checkoutCart.value?.id)

        isRedirectingToOrder.value = true
        options.guestCheckoutEmailCookie.value = null
        options.hasExplicitGuestIdentity.value = false
        await openConfirmation(orderId)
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
        leavePaymentStep,
        cleanup,
        loadShippingOptions,
        preparePaymentStep,
        scheduleRefresh,
        handleSubmit
    }
}
