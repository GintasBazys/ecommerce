import { assertCartHasEmail, assertCartOwnership } from "#server/utils/cart"
import { serverFailure } from "#server/utils/errors"
import {
    assertMedusaResponse,
    createMedusaError,
    fetchMedusaJson,
    fetchMedusaResponse,
    forwardSetCookies,
    getSetCookieHeaders,
    safeJson,
    SLOW_REQUEST_TIMEOUT_MS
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

    const { cart } = await fetchMedusaJson<{ cart?: { email?: string | null } }>(event, `/store/carts/${trustedCartId}?fields=id,email`)
    assertCartHasEmail(cart)

    const medusaRes = await fetchMedusaResponse(event, `/store/carts/${trustedCartId}/complete`, {
        method: "POST",
        timeoutMs: SLOW_REQUEST_TIMEOUT_MS
    })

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

    return result
})
