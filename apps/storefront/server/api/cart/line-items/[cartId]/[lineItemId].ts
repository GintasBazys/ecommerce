import { assertCartOwnership } from "#server/utils/cart"
import { CART_ITEM_NOT_FOUND_MESSAGE, changeCartItems } from "#server/utils/cart-items"
import { customerError } from "#server/utils/errors"
import { requireMedusaId } from "#server/utils/request"

type UpdateLineItemBody = {
    quantity?: number
}

export default defineEventHandler(async (event) => {
    const cartId = getRouterParam(event, "cartId")
    const lineItemId = requireMedusaId(getRouterParam(event, "lineItemId"), "cali", CART_ITEM_NOT_FOUND_MESSAGE)
    const { quantity } = await readBody<UpdateLineItemBody>(event)

    if (typeof quantity !== "number" || quantity <= 0) {
        throw customerError(400, "api.cart.quantityMin")
    }

    return changeCartItems(event, assertCartOwnership(event, cartId), {
        path: `/${lineItemId}`,
        method: "POST",
        body: { quantity },
        failureLog: "Unable to update line item"
    })
})
