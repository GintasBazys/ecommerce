import { assertCartOwnership } from "#server/utils/cart"
import { serverFailure } from "#server/utils/errors"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"

export default defineEventHandler(async (event) => {
    const { cart_id: cartId } = await readBody<{ cart_id?: string }>(event)

    const trustedCartId = assertCartOwnership(event, cartId)

    const data = await fetchMedusaJson<{ shipping_options?: unknown }>(
        event,
        `/store/shipping-options?cart_id=${encodeURIComponent(trustedCartId)}`,
        { method: "GET" }
    )

    if (!Array.isArray(data.shipping_options)) {
        throw serverFailure(502, "Medusa returned no shipping options list")
    }

    return data.shipping_options
})
