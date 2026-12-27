import { loadStripe } from "@stripe/stripe-js/pure"
import { useTimeoutFn } from "@vueuse/core"

import type { Stripe, StripeElements, StripeLinkAuthenticationElement, StripePaymentElement } from "@stripe/stripe-js"
import type { ComputedRef, ShallowRef } from "vue"
import type { CheckoutDelivery } from "~/composables/checkout/useCheckoutDelivery"
import type { CheckoutStoreCredit } from "~/composables/checkout/useCheckoutStoreCredit"
import type { CheckoutCart, CheckoutStep, CreatePaymentIntentPayload } from "~/types/checkout"

import { useOrderCompletion } from "~/composables/checkout/useOrderCompletion"
import { CustomerFacingError, useApiErrorMessage } from "~/composables/shared/useApiErrorMessage"
import { isCartPaidByCredit } from "~/utils/cartCredits"
import { isPaid } from "~/utils/stripePayment"
import { API_ERROR_MESSAGES } from "~~/shared/api-errors"

const REFRESH_DELAY_MS = 350

// The payment step of checkout: keeps the customer's choices on the cart, shows Stripe's form for the total they lead to,
// and places the order.
export function useCheckoutPayment(options: {
    checkoutCart: ComputedRef<CheckoutCart | null>
    currentStep: ShallowRef<CheckoutStep>
    addressCompleted: ComputedRef<boolean>
    cartFingerprint: ComputedRef<string>
    errorMessage: ShallowRef<string | null>
    delivery: Pick<CheckoutDelivery, "isReady" | "optionIds" | "load" | "sync" | "reset">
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
    const isCheckoutActive = shallowRef<boolean>(true)
    const isCheckoutReady = shallowRef<boolean>(false)
    // The client secret of the payment form that is shown. Stripe cannot change it on existing elements.
    const clientSecretValue = shallowRef<string | null>(null)
    // Gift cards and store credit that pay for the whole order (shipping included) leave nothing to pay by
    // card: the cart is completed without a Stripe payment.
    const isPaymentRequired = computed<boolean>(() => !isCartPaidByCredit(options.checkoutCart.value))
    const refreshRequest = shallowRef<Promise<void> | null>(null)
    const refreshTimer = useTimeoutFn(refreshAndReport, REFRESH_DELAY_MS, { immediate: false })
    // The shopper's latest choices are not on the cart yet: paying now could charge for the ones before.
    const isPaymentInitializing = computed<boolean>(() => refreshTimer.isPending.value || refreshRequest.value !== null)

    let stripe: Stripe | null = null
    let elements: StripeElements | null = null
    let paymentElement: StripePaymentElement | null = null
    let linkAuthElement: StripeLinkAuthenticationElement | null = null
    // The cart and choices the payment was last prepared for.
    let preparedSignature = ""
    let isRefreshNeededAgain = false

    async function initializeStripe(): Promise<void> {
        stripe = await loadStripe(config.public.stripePublicKey)

        if (!stripe) {
            console.error("Stripe failed to initialize: Stripe.js not loaded")
            throw new CustomerFacingError(t("checkout.payment.stripeUnavailable"))
        }
    }

    function getPaymentSignature(): string {
        return `${options.cartFingerprint.value}|${options.delivery.optionIds.value.join(",")}`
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

    // Closing the payment step removes the containers the elements are in, so they are mounted again when it reopens.
    function leavePaymentStep(): void {
        refreshTimer.stop()
        preparedSignature = ""
        releasePaymentElements()
    }

    // For a cart that is gone or lost its address: its delivery options and what was put on it no longer hold.
    function reset(): void {
        options.storeCredit.reset()
        options.delivery.reset()
        leavePaymentStep()
    }

    // For leaving the page. The choices stay, as they are still shown while the next page loads.
    function cleanup(): void {
        isCheckoutActive.value = false
        leavePaymentStep()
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

        if (elements && clientSecretValue.value === secret) {
            await elements.fetchUpdates().catch(() => {})
            return true
        }

        releasePaymentElements()
        // Stripe shows its payment form and card errors in the page's language.
        elements = stripe.elements({ clientSecret: secret, locale: locale.value })
        linkAuthElement = elements.create("linkAuthentication")
        paymentElement = elements.create("payment")
        linkAuthElement.mount("#link-authentication-element")
        paymentElement.mount("#payment-element")
        clientSecretValue.value = secret
        return true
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
        if (!isCheckoutActive.value) {
            return
        }

        await Promise.all([options.delivery.load(), options.storeCredit.load()])
        await nextTick()
        await refreshAndReport()
    }

    function canRefresh(): boolean {
        return isCheckoutActive.value && options.currentStep.value === "payment" && options.addressCompleted.value
    }

    // Puts the customer's choices on the cart and prepares the payment for the new total. A choice made while this runs
    // is picked up by another round, so when it resolves the cart has the latest ones.
    async function refreshCheckout(): Promise<void> {
        refreshTimer.stop()

        if (!canRefresh()) {
            return
        }

        if (refreshRequest.value) {
            isRefreshNeededAgain = true
        } else {
            refreshRequest.value = applyLatestChoices()
        }

        await refreshRequest.value
    }

    async function applyLatestChoices(): Promise<void> {
        try {
            do {
                isRefreshNeededAgain = false
                await applyChoices()
            } while (isRefreshNeededAgain && canRefresh())
        } finally {
            refreshRequest.value = null
        }
    }

    async function applyChoices(): Promise<void> {
        await options.delivery.sync()

        if (!options.delivery.isReady.value) {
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
            preparedSignature = signature
        } else if (signature !== preparedSignature && (await preparePayment())) {
            preparedSignature = signature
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
        if (canRefresh()) {
            refreshTimer.start()
        }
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

            if (!options.delivery.isReady.value) {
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
        // Closing the payment step while this runs clears it.
        const secret = clientSecretValue.value

        if (!stripe || !elements || !secret) {
            return false
        }

        const confirmParams = { return_url: getReturnUrl() }
        let result = await stripe.confirmPayment({ elements, confirmParams, redirect: "if_required" })

        if (result.error?.code === "payment_intent_unexpected_state") {
            // An earlier try can have paid without the order being placed (a lost response): place it now.
            if (await isAlreadyPaid(secret)) {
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
        await openConfirmation(orderId)
    }

    return {
        isLoading,
        isRedirectingToOrder,
        isPaymentInitializing,
        isCheckoutActive,
        isCheckoutReady,
        clientSecretValue,
        isPaymentRequired,
        initializeStripe,
        reset,
        leavePaymentStep,
        cleanup,
        preparePaymentStep,
        scheduleRefresh,
        handleSubmit
    }
}
