import { assertCartOwnership } from "#server/utils/cart"
import { genericError } from "#server/utils/errors"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"

export default defineEventHandler(async (event) => {
    const body = await readBody<{
        cartId: string
        promo_codes: string[]
    }>(event)

    const { cartId, promo_codes } = body

    if (!promo_codes || promo_codes.length === 0) {
        throw genericError(400)
    }

    const trustedCartId = assertCartOwnership(event, cartId)

    await fetchMedusaJson(
        event,
        `/store/carts/${trustedCartId}/promotions`,
        {
            method: "DELETE",
            body: JSON.stringify({ promo_codes })
        }
    )

    return { success: true }
})
