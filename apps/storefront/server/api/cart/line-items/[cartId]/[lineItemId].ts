import { assertCartOwnership, isPoisonedPaymentSessionError, recoverPoisonedCart, retrieveExpandedCart, syncCartCountry } from "#server/utils/cart"
import { fetchMedusaJson, toUpstreamError } from "#server/utils/medusa-proxy"

type UpdateLineItemBody = {
    quantity?: number
}

export default defineEventHandler(async (event) => {
    const cartId = getRouterParam(event, "cartId")
    const lineItemId = getRouterParam(event, "lineItemId")
    const body = await readBody<UpdateLineItemBody>(event)
    const { quantity } = body

    if (!cartId || !lineItemId || typeof quantity !== "number" || quantity <= 0) {
        throw createError({ statusCode: 400, statusMessage: "Enter a quantity of at least 1." })
    }

    const trustedCartId = assertCartOwnership(event, cartId)

    const countryCode = getCookie(event, "country_code") || null

    try {
        await fetchMedusaJson(
            event,
            `/store/carts/${trustedCartId}/line-items/${lineItemId}`,
            {
                method: "POST",
                body: JSON.stringify({ quantity })
            },
            "Could not update this cart."
        )

        const updatedCart = await retrieveExpandedCart(event, trustedCartId)

        return {
            success: true,
            cart: await syncCartCountry(event, updatedCart, countryCode)
        }
    } catch (error: unknown) {
        if (isPoisonedPaymentSessionError(error)) {
            const currentCart = await retrieveExpandedCart(event, trustedCartId)
            const currentItems = currentCart.items ?? []
            const existingItem = currentItems.find((item) => item.id === lineItemId)

            if (!existingItem?.variant_id) {
                throw createError({ statusCode: 404, statusMessage: "We couldn't find that item in your cart. Please refresh the page and try again." })
            }

            const nextItems = currentItems.map((item) => item.id === lineItemId ? { ...item, quantity } : item)

            const recoveredCart = await recoverPoisonedCart({
                event,
                currentCart,
                nextItems,
                countryCode,
                emptyMessage: "Your previous checkout payment session could not be cleared, so we started a fresh cart and reapplied your quantity change.",
                preservedMessage: "Your previous checkout payment session could not be cleared, so we moved your cart into a fresh cart and reapplied your quantity change."
            })

            if (recoveredCart) {
                return recoveredCart
            }
        }

        throw toUpstreamError(error, "Unable to update line item")
    }
})
