import type { StoreCartLike } from "#server/utils/cart"
import type { H3Event } from "h3"
import type { ApiMessageKey } from "~~/shared/api-errors"

import { createCartWithItems, getCartContext, getCartCookieOptions, readChangedCart, retrieveExpandedCart } from "#server/utils/cart"
import { fetchMedusaJson, getUpstreamMessage, toUpstreamError } from "#server/utils/medusa-proxy"

export const CART_ITEM_NOT_FOUND_MESSAGE = "api.cart.itemNotFound"

type CartItem = NonNullable<StoreCartLike["items"]>[number]

type CartItemsChange = {
    // The Medusa request, below the cart's /line-items.
    path?: string
    method: "POST" | "DELETE"
    body?: Record<string, unknown>
    // The same change made to the cart's items here, for a cart that has to be rebuilt.
    applyTo: (items: CartItem[]) => CartItem[]
    // Message keys (i18n/locales/*.json) for a rebuilt cart that is empty, and for one that kept the items.
    emptyMessage: ApiMessageKey
    preservedMessage: ApiMessageKey
    failureLog: string
}

type CartItemsResult = {
    success: true
    // Null when the change was made but the cart could not be read back.
    cart: StoreCartLike | null
    recovered?: true
    recoveryMessage?: ApiMessageKey
}

// Medusa refuses to change a cart whose payment session it cannot clear.
export function isPoisonedPaymentSessionError(error: unknown): boolean {
    return getUpstreamMessage(error)?.toLowerCase().includes("payment session") ?? false
}

// Changes the items of the shopper's own cart. A cart Medusa refuses to change because of its payment session is
// replaced by a new one with the changed items.
export async function changeCartItems(event: H3Event, cartId: string, change: CartItemsChange): Promise<CartItemsResult> {
    try {
        await fetchMedusaJson(event, `/store/carts/${cartId}/line-items${change.path ?? ""}`, {
            method: change.method,
            ...(change.body ? { body: JSON.stringify(change.body) } : {})
        })

        return { success: true, cart: await readChangedCart(event, cartId) }
    } catch (error: unknown) {
        const recovered = isPoisonedPaymentSessionError(error) ? await rebuildCart(event, cartId, change) : null

        if (recovered) {
            return recovered
        }

        throw toUpstreamError(error, change.failureLog)
    }
}

// Null when there is no region to create the new cart in.
async function rebuildCart(event: H3Event, cartId: string, change: CartItemsChange): Promise<CartItemsResult | null> {
    const currentCart = await retrieveExpandedCart(event, cartId)
    const items = change.applyTo(currentCart.items ?? [])
    const { countryCode, regionId } = getCartContext(event, currentCart.region_id)

    if (!regionId) {
        return null
    }

    const cart = await createCartWithItems(event, regionId, countryCode, items)
    setCookie(event, "cart_id", cart.id, getCartCookieOptions(event))

    return { success: true, cart, recovered: true, recoveryMessage: items.length ? change.preservedMessage : change.emptyMessage }
}
