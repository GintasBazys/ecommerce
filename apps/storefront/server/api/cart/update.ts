import { requireSessionCartId, retrieveExpandedCart } from "#server/utils/cart"
import { validateAddress } from "#server/utils/customer-address"
import { fetchMedusaJson, toUpstreamError } from "#server/utils/medusa-proxy"

// Saves the checkout's billing address, and the delivery address when it is a different one, on the cart.
export default defineEventHandler(async (event) => {
    const body = await readBody<{ billing_address?: unknown; shipping_address?: unknown }>(event)

    const trustedCartId = requireSessionCartId(event)
    const billingAddress = validateAddress(body?.billing_address)
    const shippingAddress = body?.shipping_address ? validateAddress(body.shipping_address) : null

    try {
        await fetchMedusaJson(
            event,
            `/store/carts/${trustedCartId}`,
            {
                method: "POST",
                body: JSON.stringify({
                    billing_address: billingAddress,
                    ...(shippingAddress ? { shipping_address: shippingAddress } : {})
                })
            }
        )

        return {
            cart: await retrieveExpandedCart(event, trustedCartId)
        }
    } catch (error: unknown) {
        throw toUpstreamError(error, "Failed to update cart")
    }
})
