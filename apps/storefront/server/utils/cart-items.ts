import type { StoreCartLike } from "#server/utils/cart"
import type { H3Event } from "h3"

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
    failureLog: string
}

type CartItemsResult = {
    success: true
    // Null when the change was made but the cart could not be read back.
    cart: StoreCartLike | null
    // The cart is a new one: it has the items, but not the email, addresses or codes of the old one.
    recovered?: true
}

// Medusa could not cancel the cart's payment at Stripe, so it will not change the total. An already paid cart gets another
// refusal (medusa-proxy.ts) and must never match: a new cart in its place would be paid for a second time.
export function isPoisonedPaymentSessionError(error: unknown): boolean {
    return /could not delete all payment sessions/i.test(getUpstreamMessage(error) ?? "")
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

    return { success: true, cart, recovered: true }
}
