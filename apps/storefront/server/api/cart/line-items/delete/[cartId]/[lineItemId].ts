import { assertCartOwnership, isPoisonedPaymentSessionError, recoverPoisonedCart, retrieveExpandedCart, syncCartContext, CART_ITEM_NOT_FOUND_MESSAGE } from "#server/utils/cart"
import { genericError } from "#server/utils/errors"
import { fetchMedusaJson, toUpstreamError } from "#server/utils/medusa-proxy"
import { requireMedusaId } from "#server/utils/request"

export default defineEventHandler(async (event) => {
    // Not on GET, which a link on another site could send with the shopper's cookies.
    if (event.method !== "DELETE") {
        throw genericError(405)
    }

    const cartId = getRouterParam(event, "cartId")
    const lineItemId = requireMedusaId(getRouterParam(event, "lineItemId"), "cali", CART_ITEM_NOT_FOUND_MESSAGE)
    const countryCode = getCookie(event, "country_code") || null
    let currentCart: Awaited<ReturnType<typeof retrieveExpandedCart>> | null = null

    const trustedCartId = assertCartOwnership(event, cartId)

    try {
        await fetchMedusaJson(
            event,
            `/store/carts/${trustedCartId}/line-items/${lineItemId}`,
            { method: "DELETE" }
        )

        const updatedCart = await retrieveExpandedCart(event, trustedCartId)

        return {
            success: true,
            cart: await syncCartContext(event, updatedCart, countryCode)
        }
    } catch (error: unknown) {
        if (isPoisonedPaymentSessionError(error)) {
            currentCart = currentCart ?? await retrieveExpandedCart(event, trustedCartId)
            const nextItems = (currentCart.items ?? []).filter((item) => item.id !== lineItemId)

            const recoveredCart = await recoverPoisonedCart({
                event,
                currentCart,
                nextItems,
                countryCode,
                emptyMessage: "api.cartRecovery.removedEmpty",
                preservedMessage: "api.cartRecovery.removedPreserved"
            })

            if (recoveredCart) {
                return recoveredCart
            }
        }

        throw toUpstreamError(error, "Failed to remove item from cart")
    }
})
