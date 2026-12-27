import { useEventListener, useTimeoutFn } from "@vueuse/core"

import type { CustomerDTO } from "@medusajs/types"
import type { ComputedRef, Ref, ShallowRef } from "vue"
import type { CheckoutDelivery } from "~/composables/checkout/useCheckoutDelivery"
import type { CheckoutStoreCredit } from "~/composables/checkout/useCheckoutStoreCredit"
import type { CheckoutCart, CheckoutStep, CreatePaymentIntentPayload } from "~/types/checkout"

import { useOrderCompletion } from "~/composables/checkout/useOrderCompletion"
import { useStripePaymentForm } from "~/composables/checkout/useStripePaymentForm"
import { useApiErrorMessage } from "~/composables/shared/useApiErrorMessage"
import { isCartPaidByCredit } from "~/utils/cartCredits"
import { getPaymentOutcome, STRIPE_SECRET_QUERY_KEY } from "~/utils/stripePayment"
import { API_ERROR_MESSAGES, getApiErrorMessage, getApiErrorStatus } from "~~/shared/api-errors"

const REFRESH_DELAY_MS = 350

// The payment step of checkout. While it is open it keeps the customer's choices on the cart and shows Stripe's form for
// the total they lead to; then it takes the payment and places the order.
export function useCheckoutPayment(options: {
    cartStore: Pick<ReturnType<typeof useCartStore>, "assignCustomer" | "loadCart">
    customer: Ref<Pick<CustomerDTO, "id"> | null>
    checkoutCart: ComputedRef<CheckoutCart | null>
    currentStep: ShallowRef<CheckoutStep>
    addressCompleted: ComputedRef<boolean>
    cartFingerprint: ComputedRef<string>
    errorMessage: ShallowRef<string | null>
    delivery: Pick<CheckoutDelivery, "isReady" | "optionIds" | "selectedOptionId" | "load" | "sync" | "reset">
    storeCredit: Pick<CheckoutStoreCredit, "useStoreCredit" | "load" | "sync" | "reset">
}) {
    const { $api } = useNuxtApp()
    const { placeOrder, openConfirmation } = useOrderCompletion()
    const localePath = useLocalePath()
    const { t } = useNuxtApp().$i18n
    const { apiErrorMessage } = useApiErrorMessage()
    const form = useStripePaymentForm()
    const isLoading = shallowRef<boolean>(false)
    // The shopper is on their way to another page: their order, or the one that follows a payment still in progress.
    const isRedirecting = shallowRef<boolean>(false)
    // Between start() and stop(), as the page loads what checkout needs first.
    const isRunning = shallowRef<boolean>(false)
    const hasAddress = computed<boolean>(() => Boolean(options.checkoutCart.value?.id && options.addressCompleted.value))
    const isOpen = computed<boolean>(() => isRunning.value && hasAddress.value && options.currentStep.value === "payment")
    // Gift cards and store credit that pay for the whole order (shipping included) leave nothing to pay by
    // card: the cart is completed without a Stripe payment.
    const isPaymentRequired = computed<boolean>(() => !isCartPaidByCredit(options.checkoutCart.value))
    const refreshRequest = shallowRef<Promise<void> | null>(null)
    const refreshTimer = useTimeoutFn(refreshAndReport, REFRESH_DELAY_MS, { immediate: false })
    // The shopper's latest choices are not on the cart yet: paying now could charge for the ones before.
    const isPaymentInitializing = computed<boolean>(() => refreshTimer.isPending.value || refreshRequest.value !== null)

    // The cart and choices the payment was last prepared for.
    let preparedSignature = ""
    let isRefreshNeededAgain = false

    watch(isOpen, (open) => (open ? openStep() : closeStep()))
    watch([options.delivery.selectedOptionId, options.storeCredit.useStoreCredit, options.cartFingerprint], () => {
        if (isOpen.value) {
            refreshTimer.start()
        }
    })
    // A cart that is gone or lost its address: its delivery options and what was put on it no longer hold.
    watch(hasAddress, (has) => {
        if (isRunning.value && !has) {
            options.storeCredit.reset()
            options.delivery.reset()
        }
    })

    // The Back button on a bank's page can bring checkout back as it was left: locked, waiting for that payment.
    useEventListener("pageshow", (event) => {
        if (event.persisted) {
            reloadNuxtApp({ force: true })
        }
    })

    async function start(): Promise<void> {
        await form.load()
        isRunning.value = true
    }

    // For leaving the page. The customer's choices stay, as they are still shown while the next page loads.
    function stop(): void {
        isRunning.value = false
        closeStep()
    }

    // Loads what the step offers (the delivery options for the address, the store credit balance), then puts the
    // customer's choices on the cart and prepares the payment.
    async function openStep(): Promise<void> {
        await Promise.all([options.delivery.load(), options.storeCredit.load()])
        await refreshAndReport()
    }

    // Closing the step removes the containers of Stripe's form, so it is shown anew when the step reopens.
    function closeStep(): void {
        refreshTimer.stop()
        preparedSignature = ""
        form.release()
    }

    // Shows the payment form for the cart as it is now. False when there is none to show: the payment step closed meanwhile,
    // or the cart is paid already (a lost response, a closed browser) and the shopper is sent on to its order.
    async function preparePayment(): Promise<boolean> {
        try {
            const { clientSecret, total } = await $api<CreatePaymentIntentPayload>("/api/orders/create-payment-intent", {
                method: "POST",
                credentials: "include",
                body: { cartId: options.checkoutCart.value?.id }
            })

            if (await followStartedPayment(clientSecret)) {
                return false
            }

            await requireShownTotal(total)
            return isOpen.value && (await form.show(clientSecret))
        } catch (error) {
            console.error("Failed to create payment intent:", error)
            options.errorMessage.value = apiErrorMessage(error, t("checkout.payment.optionsFailed"))
            throw error
        }
    }

    // Shoppers must see what they pay. The cart on the page can be behind Medusa's: another tab changed it, or reloading
    // it after a change failed.
    async function requireShownTotal(total: number): Promise<void> {
        if (options.checkoutCart.value?.total !== total) {
            await options.cartStore.loadCart()
        }

        if (options.checkoutCart.value?.total !== total) {
            throw new Error("The page does not show the cart's current total")
        }
    }

    // Puts the customer's choices on the cart and prepares the payment for the new total. A choice made while this runs
    // is picked up by another round, so when it resolves the cart has the latest ones.
    async function refreshCheckout(): Promise<void> {
        refreshTimer.stop()

        if (!isOpen.value) {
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
            } while (isRefreshNeededAgain && isOpen.value)
        } finally {
            refreshRequest.value = null
        }
    }

    async function applyChoices(): Promise<void> {
        try {
            // Signing in links the cart to the customer, but goes on when that fails. An order needs it linked.
            if (options.customer.value) {
                await options.cartStore.assignCustomer(options.customer.value.id)
            }

            await options.delivery.sync()
        } catch (error: unknown) {
            // Medusa does not change a cart with a payment made or in progress. Preparing it sends the shopper on to that one.
            if (!isStartedPaymentRefusal(error) || (await preparePayment())) {
                throw error
            }

            return
        }

        if (!options.delivery.isReady.value) {
            return
        }

        // A failure here leaves the order without the credit; payment goes on with what the cart shows.
        await options.storeCredit.sync().catch((error: unknown) => {
            console.error("Failed to update store credit:", error)
            options.errorMessage.value = apiErrorMessage(error, t("checkout.payment.storeCreditFailed"))
        })

        const signature = `${options.cartFingerprint.value}|${options.delivery.optionIds.value.join(",")}`

        if (!isPaymentRequired.value) {
            form.release()
            preparedSignature = signature
        } else if (signature !== preparedSignature && (await preparePayment())) {
            preparedSignature = signature
        }
    }

    function isStartedPaymentRefusal(error: unknown): boolean {
        const key = getApiErrorMessage(error)?.key
        return key === API_ERROR_MESSAGES.cartAlreadyPaid || key === API_ERROR_MESSAGES.paymentInProgress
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

    async function handleSubmit(): Promise<void> {
        if (isLoading.value) {
            return
        }

        isLoading.value = true
        options.errorMessage.value = null

        try {
            // A choice made just before the click must be on the cart before anything is charged.
            await refreshCheckout()

            if (isRedirecting.value || !options.delivery.isReady.value) {
                return
            }

            await (isPaymentRequired.value ? payByCard() : placeOrderPaidByCredit())
        } catch (error: unknown) {
            console.error("Checkout submission failed:", error)
            options.errorMessage.value = apiErrorMessage(error, t("checkout.payment.placeFailed"))
        } finally {
            isLoading.value = false
        }
    }

    // Gift cards or store credit cover the order, so there is no card to confirm. Medusa refuses when that is no longer so,
    // for example after a change in another tab. Only then is the cart loaded again: after a lost response the order can
    // exist, and loading its cart would replace the cookie that a second try needs to open it.
    async function placeOrderPaidByCredit(): Promise<void> {
        let orderId: string

        try {
            orderId = await placeOrder(options.checkoutCart.value?.id)
        } catch (error: unknown) {
            const status = getApiErrorStatus(error)

            if (status === null || status >= 500) {
                throw error
            }

            await options.cartStore.loadCart()

            if (!isPaymentRequired.value) {
                throw error
            }

            options.errorMessage.value = t("checkout.payment.changed")
            return
        }

        await openOrder(orderId)
    }

    // Charges the card and places the order. A failed payment shows Stripe's message.
    async function payByCard(): Promise<void> {
        const clientSecret = form.clientSecret.value
        const result = await form.confirm(getReturnUrl().href)

        if (!clientSecret || !result) {
            return
        }

        if (result.error?.code === "payment_intent_unexpected_state") {
            await recoverFromChangedPayment(clientSecret)
            return
        }

        if (result.error) {
            options.errorMessage.value = result.error.message ?? t(API_ERROR_MESSAGES.paymentDeclined)
            return
        }

        if (getPaymentOutcome(result.paymentIntent.status) !== "paid") {
            await followPayment(clientSecret)
            return
        }

        let orderId: string

        try {
            orderId = await placeOrder(options.checkoutCart.value?.id)
        } catch (error: unknown) {
            // The money is taken, so the shopper must not be asked to pay again: the return page says so and tries again.
            console.error("Could not place the paid order:", error)
            await followPayment(clientSecret)
            return
        }

        await openOrder(orderId)
    }

    async function openOrder(orderId: string): Promise<void> {
        isRedirecting.value = true
        await openConfirmation(orderId)
    }

    // The payment on the page is no longer the cart's, for example after a change in another tab, and the total can be
    // another one: shows the cart as it is and leaves paying to the shopper.
    async function recoverFromChangedPayment(clientSecret: string): Promise<void> {
        if (await followStartedPayment(clientSecret)) {
            return
        }

        await options.cartStore.loadCart()
        preparedSignature = ""
        await refreshCheckout()

        if (!isRedirecting.value) {
            options.errorMessage.value = t("checkout.payment.changed")
        }
    }

    // True when the payment is made already, or the bank is at it, and the shopper is on their way to the return page.
    async function followStartedPayment(clientSecret: string): Promise<boolean> {
        const outcome = await form.retrieveOutcome(clientSecret)

        // The shopper may have left checkout while Stripe answered.
        if ((outcome !== "paid" && outcome !== "processing") || !isOpen.value) {
            return false
        }

        await followPayment(clientSecret)
        return true
    }

    // Opens the return page, which places the order of a paid cart or says what happens next, as when the shopper comes back
    // from their bank's site. A full page load, as Stripe's would be, keeps the secret in the address out of analytics.
    async function followPayment(clientSecret: string): Promise<void> {
        const url = getReturnUrl()
        url.searchParams.set(STRIPE_SECRET_QUERY_KEY, clientSecret)
        isRedirecting.value = true
        await navigateTo(url.href, { external: true })
    }

    // The cart is named because the shopper can have another one by the time they are back (pages/payment-return.vue).
    function getReturnUrl(): URL {
        return new URL(localePath({ path: "/payment-return", query: { cart: options.checkoutCart.value?.id } }), window.location.origin)
    }

    return {
        isLoading,
        isRedirecting,
        isPaymentInitializing,
        clientSecret: form.clientSecret,
        isPaymentRequired,
        start,
        stop,
        handleSubmit
    }
}
