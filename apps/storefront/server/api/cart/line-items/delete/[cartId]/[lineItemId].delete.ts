import { assertCartOwnership } from "#server/utils/cart"
import { CART_ITEM_NOT_FOUND_MESSAGE, changeCartItems } from "#server/utils/cart-items"
import { requireMedusaId } from "#server/utils/request"

export default defineEventHandler(async (event) => {
    const cartId = getRouterParam(event, "cartId")
    const lineItemId = requireMedusaId(getRouterParam(event, "lineItemId"), "cali", CART_ITEM_NOT_FOUND_MESSAGE)

    return changeCartItems(event, assertCartOwnership(event, cartId), {
        path: `/${lineItemId}`,
        method: "DELETE",
        applyTo: (items) => items.filter((item) => item.id !== lineItemId),
        emptyMessage: "api.cartRecovery.removedEmpty",
        preservedMessage: "api.cartRecovery.removedPreserved",
        failureLog: "Failed to remove item from cart"
    })
})
