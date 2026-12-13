import { canTrackServerAnalytics, useServerPostHog } from "../../utils/posthog"

import { assertCartOwnership } from "#server/utils/cart"
import {
    assertMedusaResponse,
    createMedusaError,
    fetchMedusaResponse,
    forwardSetCookies,
    getSetCookieHeaders,
    safeJson
} from "#server/utils/medusa-proxy"
import { grantOrderAccess } from "#server/utils/order-access"
import { API_ERROR_MESSAGES } from "~~/shared/api-errors"

type CompleteCartResult = {
    order?: { id?: string }
    error?: { message?: string; type?: string }
} & Record<string, unknown>

const PLACE_ORDER_FAILED_MESSAGE = "We couldn't place your order. Please check your details and try again."

export default defineEventHandler(async (event) => {
    const { cartId } = await readBody(event)
    const trustedCartId = assertCartOwnership(event, cartId)

    const medusaRes = await fetchMedusaResponse(event, `/store/carts/${trustedCartId}/complete`, { method: "POST" })

    forwardSetCookies(event, getSetCookieHeaders(medusaRes))
    await assertMedusaResponse(medusaRes, PLACE_ORDER_FAILED_MESSAGE)

    const result = await safeJson<CompleteCartResult>(medusaRes)

    if (!result) {
        throw createError({ statusCode: 502, statusMessage: API_ERROR_MESSAGES.unavailable })
    }

    // Medusa answers 200 with the cart and an error when it could not place the order (stock ran out,
    // payment not authorized). The cart is still usable, so keep its cookie.
    if (!result.order?.id) {
        console.error("Cart completion did not create an order:", result.error?.message)
        throw createMedusaError(400, result.error ?? null, PLACE_ORDER_FAILED_MESSAGE)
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
                order_id: result?.order?.id
            }
        })
    }

    return result
})
