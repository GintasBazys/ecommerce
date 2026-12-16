import { assertCartOwnership } from "#server/utils/cart"
import { customerError } from "#server/utils/errors"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"

export default defineEventHandler(async (event) => {
    const body = await readBody<{ cartId: string; promoCode: string }>(event)

    if (!body.cartId || !body.promoCode) {
        throw customerError(400, "api.cart.promoRequired")
    }

    const trustedCartId = assertCartOwnership(event, body.cartId)

    return fetchMedusaJson(
        event,
        `/store/carts/${trustedCartId}/promotions`,
        {
            method: "POST",
            body: JSON.stringify({
                promo_codes: [body.promoCode]
            })
        }
    )
})
