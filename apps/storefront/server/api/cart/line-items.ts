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
        applyTo: (items) => {
            const existingItem = items.find((item) => item.variant_id === variant_id)

            return existingItem
                ? items.map((item) => (item.id === existingItem.id ? { ...item, quantity: Number(item.quantity ?? 0) + quantity } : item))
                : [...items, { id: `pending-${variant_id}`, variant_id, quantity }]
        },
        emptyMessage: "api.cartRecovery.addedEmpty",
        preservedMessage: "api.cartRecovery.addedPreserved",
        failureLog: "Failed to update cart"
    })
})
