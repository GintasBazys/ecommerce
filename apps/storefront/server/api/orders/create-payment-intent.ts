import { assertCartOwnership } from "#server/utils/cart"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import { STRIPE_PAYMENT_PROVIDER } from "@/utils/consts"
import { API_ERROR_MESSAGES } from "~~/shared/api-errors"

type StripeSessionData = {
    client_secret?: string
    publishable_key?: string
    stripe_account?: string
}

type PaymentSession = {
    provider_id: string
    data?: StripeSessionData
}

type PaymentCart = {
    id: string
    payment_collection?: {
        id?: string
        payment_sessions?: PaymentSession[]
    }
}

type CartPayload = {
    cart?: PaymentCart
}

type PaymentCollectionPayload = {
    payment_collection?: {
        id?: string
    }
}

export default defineEventHandler(async (event) => {
    const config = useRuntimeConfig()
    const { cartId } = await readBody(event)
    const trustedCartId = assertCartOwnership(event, cartId)

    async function fetchCart() {
        const data = await fetchMedusaJson<CartPayload>(
            event,
            `/store/carts/${trustedCartId}`,
            { method: "GET" }
        )

        if (!data.cart?.id) {
            console.error("Medusa returned no cart to prepare for payment")
            throw createError({ statusCode: 502, statusMessage: API_ERROR_MESSAGES.generic })
        }

        return data.cart
    }

    let cart = await fetchCart()

    let paymentCollectionId = cart.payment_collection?.id

    if (!paymentCollectionId) {
        const { payment_collection } = await fetchMedusaJson<PaymentCollectionPayload>(
            event,
            "/store/payment-collections",
            {
                method: "POST",
                body: JSON.stringify({ cart_id: cart.id })
            }
        )

        paymentCollectionId = payment_collection?.id
    }

    if (!paymentCollectionId) {
        console.error("Medusa returned no payment collection")
        throw createError({ statusCode: 502, statusMessage: API_ERROR_MESSAGES.generic })
    }

    cart = await fetchCart()

    let stripeSession = cart.payment_collection?.payment_sessions?.find(
        (session: { provider_id: string; data?: StripeSessionData }) => session.provider_id === STRIPE_PAYMENT_PROVIDER
    )

    if (!stripeSession?.data?.client_secret) {
        await fetchMedusaJson(
            event,
            `/store/payment-collections/${paymentCollectionId}/payment-sessions`,
            {
                method: "POST",
                body: JSON.stringify({ provider_id: STRIPE_PAYMENT_PROVIDER })
            }
        )

        cart = await fetchCart()

        stripeSession = cart.payment_collection?.payment_sessions?.find(
            (session) => session.provider_id === STRIPE_PAYMENT_PROVIDER
        )
    }

    if (!stripeSession?.data?.client_secret) {
        console.error("Medusa returned no Stripe client secret")
        throw createError({ statusCode: 502, statusMessage: API_ERROR_MESSAGES.generic })
    }

    return {
        clientSecret: stripeSession.data.client_secret,
        publishableKey: config.public.STRIPE_PUBLIC_KEY
    }
})
