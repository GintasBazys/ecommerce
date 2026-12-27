import type { PaymentIntent, Stripe } from "@stripe/stripe-js"

// What Stripe adds to the return URL when a shopper comes back from paying on another site. It lets whoever has it
// read the payment, so it must stay out of analytics and logs.
export const STRIPE_SECRET_QUERY_KEY = "payment_intent_client_secret"

// - paid: the shopper's part is done and the cart can become an order.
// - processing: the bank has not confirmed yet; Stripe's webhook places the order when it does.
// - unpaid: the shopper still has to pay.
export type PaymentOutcome = "paid" | "processing" | "unpaid"

export function getPaymentOutcome(status: PaymentIntent.Status): PaymentOutcome {
    if (status === "succeeded" || status === "requires_capture") {
        return "paid"
    }

    return status === "processing" ? "processing" : "unpaid"
}

// How a payment went, or null when Stripe does not say.
export async function retrievePaymentOutcome(stripe: Stripe | null, clientSecret: string): Promise<PaymentOutcome | null> {
    const status = (await stripe?.retrievePaymentIntent(clientSecret))?.paymentIntent?.status
    return status ? getPaymentOutcome(status) : null
}
