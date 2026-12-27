import type { StoreCartLike } from "#server/utils/cart"
import type { H3Event } from "h3"

import { createCartWithItems, getCartContext, getCartCookieOptions, getSessionCartId, retrieveExpandedCart, syncCartContext } from "#server/utils/cart"
import { toUpstreamError } from "#server/utils/medusa-proxy"
import { getRequiredRegionId } from "#server/utils/region"
import { getApiErrorStatus } from "~~/shared/api-errors"

// The cart, or null when it is gone or has become an order: the shopper then needs a new one. Any other failure is
// thrown, so a brief Medusa error never costs the shopper their cart.
async function findOpenCart(event: H3Event, cartId: string): Promise<StoreCartLike | null> {
    try {
        const cart = await retrieveExpandedCart(event, cartId)
        return cart.completed_at ? null : cart
    } catch (error: unknown) {
        if (getApiErrorStatus(error) === 404) {
            return null
        }

        throw error
    }
}

export default defineEventHandler(async (event) => {
    const query = getQuery(event)

    const regionId = getRequiredRegionId(query.region_id)

    // POST starts a new cart, as after an order. GET loads the current one and creates one only when there is none, so a
    // link on another site cannot empty a shopper's cart.
    const cartId = event.method === "POST" ? null : getSessionCartId(event)
    const context = getCartContext(event, regionId)

    try {
        const currentCart = cartId ? await findOpenCart(event, cartId) : null

        if (currentCart) {
            return { cart: await syncCartContext(event, currentCart, context), regionId }
        }

        const cart = await createCartWithItems(event, regionId, context.countryCode, [])
        setCookie(event, "cart_id", cart.id, getCartCookieOptions(event))

        return { cart, regionId }
    } catch (error: unknown) {
        throw toUpstreamError(error, "Failed to load cart")
    }
})
