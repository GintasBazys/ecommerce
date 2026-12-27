import { loadStripe } from "@stripe/stripe-js/pure"

import type { PaymentIntentResult, Stripe, StripeElements, StripeLinkAuthenticationElement, StripePaymentElement } from "@stripe/stripe-js"
import type { PaymentOutcome } from "~/utils/stripePayment"

import { CustomerFacingError } from "~/composables/shared/useApiErrorMessage"
import { retrievePaymentOutcome } from "~/utils/stripePayment"

// Stripe's payment form in the payment step (CheckoutPaymentStep.vue has its containers).
export function useStripePaymentForm() {
    const config = useRuntimeConfig()
    const { t, locale } = useNuxtApp().$i18n
    // The payment the form is shown for. Stripe cannot change it on existing elements.
    const clientSecret = shallowRef<string | null>(null)

    let stripe: Stripe | null = null
    let elements: StripeElements | null = null
    let paymentElement: StripePaymentElement | null = null
    let linkAuthElement: StripeLinkAuthenticationElement | null = null

    async function load(): Promise<void> {
        stripe = await loadStripe(config.public.stripePublicKey)

        if (!stripe) {
            console.error("Stripe failed to initialize: Stripe.js not loaded")
            throw new CustomerFacingError(t("checkout.payment.stripeUnavailable"))
        }
    }

    // False when the containers are not on the page, because the payment step closed.
    async function show(secret: string): Promise<boolean> {
        await nextTick()

        if (!stripe || !document.getElementById("link-authentication-element") || !document.getElementById("payment-element")) {
            return false
        }

        if (elements && clientSecret.value === secret) {
            await elements.fetchUpdates().catch(() => {})
            return true
        }

        release()
        // Stripe shows its payment form and card errors in the page's language.
        elements = stripe.elements({ clientSecret: secret, locale: locale.value })
        linkAuthElement = elements.create("linkAuthentication")
        paymentElement = elements.create("payment")
        linkAuthElement.mount("#link-authentication-element")
        paymentElement.mount("#payment-element")
        clientSecret.value = secret
        return true
    }

    function release(): void {
        clientSecret.value = null
        paymentElement?.destroy()
        linkAuthElement?.destroy()
        paymentElement = null
        linkAuthElement = null
        elements = null
    }

    // Pays with what the shopper entered. Payment methods that open another site, such as a bank's, leave the page and
    // come back to `returnUrl` instead of resolving. Null when no form is shown.
    async function confirm(returnUrl: string): Promise<PaymentIntentResult | null> {
        return stripe && elements ? stripe.confirmPayment({ elements, confirmParams: { return_url: returnUrl }, redirect: "if_required" }) : null
    }

    // How the payment with this secret went, whether or not its form is still shown.
    function retrieveOutcome(secret: string): Promise<PaymentOutcome | null> {
        return retrievePaymentOutcome(stripe, secret)
    }

    return { clientSecret, load, show, release, confirm, retrieveOutcome }
}
