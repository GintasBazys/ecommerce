import type { PaymentIntent } from "@stripe/stripe-js"

// What Stripe adds to the return URL when a shopper comes back from paying on another site. It lets whoever has it
// read the payment, so it must stay out of analytics and logs.
export const STRIPE_SECRET_QUERY_KEY = "payment_intent_client_secret"

// The shopper's part is done and the cart can become an order.
export function isPaid(status: PaymentIntent.Status | undefined): boolean {
    return status === "succeeded" || status === "requires_capture"
}
