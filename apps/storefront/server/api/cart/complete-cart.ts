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

// Medusa's answer: { type: "order", order }, or still with status 200 { type: "cart", error } when the payment
// was not authorized. Its other refusals (stock, a cart already being completed) are error responses.
// The body is not trusted to match.
type CompleteCartResult = {
    type?: string
    order?: { id?: string } & Record<string, unknown>
    error?: { message?: string; type?: string }
}

export default defineEventHandler(async (event) => {
    const { cartId } = await readBody(event)
    const trustedCartId = assertCartOwnership(event, cartId)

    const medusaRes = await fetchMedusaResponse(event, `/store/carts/${trustedCartId}/complete`, { method: "POST" })

    forwardSetCookies(event, getSetCookieHeaders(medusaRes))
    await assertMedusaResponse(medusaRes)

    const result = await safeJson<CompleteCartResult>(medusaRes)

    if (!result) {
        throw serverFailure(502, "Medusa returned an unreadable cart completion response; the order may exist")
    }

    // The payment was not authorized: the cart is still usable, so keep its cookie.
    if (result.type === "cart" && result.error) {
        throw createMedusaError(400, result.error)
    }

    const orderId = result.order?.id
    if (result.type !== "order" || !orderId) {
        throw serverFailure(502, "Cart completion returned no order", result)
    }

    deleteCookie(event, "cart_id", { path: "/" })

    // The browser that placed the order may open its confirmation page without signing in.
    await grantOrderAccess(event, orderId)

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
                order_id: orderId
            }
        })
    }

    return result
})
