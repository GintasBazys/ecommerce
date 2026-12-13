import { canTrackServerAnalytics, useServerPostHog } from "../../utils/posthog"

import { assertCartOwnership } from "#server/utils/cart"
import { serverFailure } from "#server/utils/errors"
import {
    assertMedusaResponse,
    createMedusaError,
    fetchMedusaResponse,
    forwardSetCookies,
    getSetCookieHeaders,
    safeJson
} from "#server/utils/medusa-proxy"
import { grantOrderAccess } from "#server/utils/order-access"

// Medusa's answer: the order, or (still with status 200) the cart when the payment was not authorized.
// Its other refusals (stock, a cart already being completed) are error responses.
type CompleteCartResult =
    | { type: "order"; order: { id: string } & Record<string, unknown> }
    | { type: "cart"; error: { message: string; type: "payment_authorization_error" | "payment_requires_more_error" } }

export default defineEventHandler(async (event) => {
    const { cartId } = await readBody(event)
    const trustedCartId = assertCartOwnership(event, cartId)

    const medusaRes = await fetchMedusaResponse(event, `/store/carts/${trustedCartId}/complete`, { method: "POST" })

    forwardSetCookies(event, getSetCookieHeaders(medusaRes))
    await assertMedusaResponse(medusaRes)

    const result = await safeJson<CompleteCartResult>(medusaRes)

    if (!result) {
        throw serverFailure("Medusa returned an unreadable cart completion response; the order may exist")
    }

    // The payment was not authorized: the cart is still usable, so keep its cookie.
    if (result.type !== "order") {
        console.error("Cart completion did not create an order:", result.error.message)
        throw createMedusaError(400, result.error)
    }

    deleteCookie(event, "cart_id", { path: "/" })

    // The browser that placed the order may open its confirmation page without signing in.
    await grantOrderAccess(event, result.order.id)

    const sessionId = getHeader(event, "x-posthog-session-id")
    const distinctId = getHeader(event, "x-posthog-distinct-id")

    if (distinctId && canTrackServerAnalytics(event)) {
        const posthog = useServerPostHog()
        posthog?.capture({
            distinctId,
            event: "server_cart_completed",
            properties: {
                $session_id: sessionId,
                cart_id: trustedCartId,
                order_id: result.order.id
            }
        })
    }

    return result
})
