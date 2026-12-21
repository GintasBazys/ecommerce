import { assertCartOwnership, isPoisonedPaymentSessionError, recoverPoisonedCart, retrieveExpandedCart, syncCartContext, CART_ITEM_NOT_FOUND_MESSAGE } from "#server/utils/cart"
import { customerError } from "#server/utils/errors"
import { fetchMedusaJson, toUpstreamError } from "#server/utils/medusa-proxy"
import { isMedusaId } from "#server/utils/request"

export default defineEventHandler(async (event) => {
    const cartId = getRouterParam(event, "cartId")
    const lineItemId = getRouterParam(event, "lineItemId")
    const countryCode = getCookie(event, "country_code") || null
    let currentCart: Awaited<ReturnType<typeof retrieveExpandedCart>> | null = null

    if (!cartId || !isMedusaId(lineItemId, "cali")) {
        throw customerError(400, CART_ITEM_NOT_FOUND_MESSAGE)
    }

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
