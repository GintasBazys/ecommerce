import { assertCartOwnership } from "#server/utils/cart"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import { API_ERROR_MESSAGES } from "~~/shared/api-errors"

// Takes a gift card off the cart; its balance stays on the card.
export default defineEventHandler(async (event) => {
    const body = await readBody<{ cartId?: string; code?: string }>(event)
    const code = typeof body.code === "string" ? body.code.trim() : ""

    if (!body.cartId || !code) {
        throw createError({ statusCode: 400, statusMessage: API_ERROR_MESSAGES.generic })
    }

    const trustedCartId = assertCartOwnership(event, body.cartId)

    await fetchMedusaJson(
        event,
        `/store/carts/${trustedCartId}/gift-cards`,
        { method: "DELETE", body: JSON.stringify({ code }) }
    )

    return { success: true }
})
