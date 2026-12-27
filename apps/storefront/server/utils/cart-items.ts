import type { StoreCartLike } from "#server/utils/cart"
import type { H3Event } from "h3"

import { readChangedCart } from "#server/utils/cart"
import { fetchMedusaJson, toUpstreamError } from "#server/utils/medusa-proxy"

export const CART_ITEM_NOT_FOUND_MESSAGE = "api.cart.itemNotFound"

type CartItemsChange = {
    // The Medusa request, below the cart's /line-items.
    path?: string
    method: "POST" | "DELETE"
    body?: Record<string, unknown>
    failureLog: string
}

type CartItemsResult = {
    success: true
    // Null when the change was made but the cart could not be read back.
    cart: StoreCartLike | null
}

// Changes the items of the shopper's own cart.
export async function changeCartItems(event: H3Event, cartId: string, change: CartItemsChange): Promise<CartItemsResult> {
    try {
        await fetchMedusaJson(event, `/store/carts/${cartId}/line-items${change.path ?? ""}`, {
            method: change.method,
            ...(change.body ? { body: JSON.stringify(change.body) } : {})
        })

        return { success: true, cart: await readChangedCart(event, cartId) }
    } catch (error: unknown) {
        throw toUpstreamError(error, change.failureLog)
    }
}
