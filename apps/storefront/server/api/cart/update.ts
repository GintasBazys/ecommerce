import { requireSessionCartId, retrieveExpandedCart } from "#server/utils/cart"
import { validateAddress } from "#server/utils/customer-address"
import { fetchMedusaJson, toUpstreamError } from "#server/utils/medusa-proxy"

// Saves the checkout's billing and delivery address on the cart. Both are needed: a cart that got only one would keep
// an old address for the other.
export default defineEventHandler(async (event) => {
    const body = await readBody<{ billing_address?: unknown; shipping_address?: unknown }>(event)

    const cartId = requireSessionCartId(event)
    const addresses = {
        billing_address: validateAddress(body?.billing_address),
        shipping_address: validateAddress(body?.shipping_address)
    }

    try {
        await fetchMedusaJson(event, `/store/carts/${cartId}`, { method: "POST", body: JSON.stringify(addresses) })

        return { cart: await retrieveExpandedCart(event, cartId) }
    } catch (error: unknown) {
        throw toUpstreamError(error, "Failed to update cart")
    }
})
