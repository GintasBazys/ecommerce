import { assertCartOwnership } from "#server/utils/cart"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"

export default defineEventHandler(async (event) => {
    const body = await readBody<{ cartId: string }>(event)

    if (!body?.cartId) {
        throw createError({ statusCode: 400, statusMessage: "We couldn't find your cart. Please refresh the page and try again." })
    }

    const trustedCartId = assertCartOwnership(event, body.cartId)

    return fetchMedusaJson(
        event,
        `/store/carts/${trustedCartId}/customer`,
        { method: "POST" },
        "Could not assign this customer to the cart."
    )
})
