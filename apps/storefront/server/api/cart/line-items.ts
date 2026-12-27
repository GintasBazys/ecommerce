import { assertCartOwnership } from "#server/utils/cart"
import { changeCartItems } from "#server/utils/cart-items"
import { customerError } from "#server/utils/errors"

type CreateLineItemBody = {
    cartId?: string
    variant_id?: string
    quantity?: number
}

export default defineEventHandler(async (event) => {
    const { cartId, variant_id, quantity } = await readBody<CreateLineItemBody>(event)

    if (!cartId || !variant_id || typeof quantity !== "number" || quantity <= 0) {
        throw customerError(400, "api.cart.chooseOption")
    }

    return changeCartItems(event, assertCartOwnership(event, cartId), {
        method: "POST",
        body: { variant_id, quantity },
        failureLog: "Failed to update cart"
    })
})
