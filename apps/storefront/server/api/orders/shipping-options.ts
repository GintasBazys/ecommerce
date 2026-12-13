import { assertCartOwnership } from "#server/utils/cart"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import { API_ERROR_MESSAGES } from "~~/shared/api-errors"

export default defineEventHandler(async (event) => {
    const { cart_id: cartId } = await readBody<{ cart_id?: string }>(event)

    const trustedCartId = assertCartOwnership(event, cartId)

    const data = await fetchMedusaJson<{ shipping_options?: unknown }>(
        event,
        `/store/shipping-options?cart_id=${encodeURIComponent(trustedCartId)}`,
        { method: "GET" }
    )

    if (!Array.isArray(data.shipping_options)) {
        console.error("Medusa returned no shipping options list")
        throw createError({ statusCode: 502, statusMessage: API_ERROR_MESSAGES.generic })
    }

    return data.shipping_options
})
