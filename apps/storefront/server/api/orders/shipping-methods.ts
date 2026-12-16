import { assertCartOwnership } from "#server/utils/cart"
import { customerError } from "#server/utils/errors"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"

export default defineEventHandler(async (event) => {
    const { cart_id: cartId, option_id: optionId } = await readBody<{
        cart_id?: string
        option_id?: string
    }>(event)

    if (!cartId || !optionId) {
        throw customerError(400, "api.checkout.chooseDelivery")
    }

    const trustedCartId = assertCartOwnership(event, cartId)

    return fetchMedusaJson(
        event,
        `/store/carts/${trustedCartId}/shipping-methods`,
        {
            method: "POST",
            body: JSON.stringify({ option_id: optionId })
        }
    )
})
