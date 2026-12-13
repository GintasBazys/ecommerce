import { requireSessionCartId, retrieveExpandedCart } from "#server/utils/cart"
import { fetchMedusaJson, toUpstreamError } from "#server/utils/medusa-proxy"

interface Address {
    first_name: string
    last_name: string
    address_1: string
    address_2?: string
    city: string
    province?: string
    postal_code: string
    country_code: string
    phone?: string
}

interface UpdateCartRequestBody {
    billing_address: Address
    shipping_address?: Address
}

export default defineEventHandler(async (event) => {
    const body = await readBody<UpdateCartRequestBody>(event)
    const { billing_address, shipping_address } = body

    const trustedCartId = requireSessionCartId(event)

    try {
        await fetchMedusaJson(
            event,
            `/store/carts/${trustedCartId}`,
            {
                method: "POST",
                body: JSON.stringify({
                    billing_address,
                    ...(shipping_address ? { shipping_address } : {})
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
