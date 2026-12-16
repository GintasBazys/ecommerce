import { assertCartOwnership } from "#server/utils/cart"
import { customerError } from "#server/utils/errors"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"

// Applies a gift card (backend loyalty plugin) to the cart as a credit line that lowers its total.
export default defineEventHandler(async (event) => {
    const body = await readBody<{ cartId?: string; code?: string }>(event)
    const code = typeof body.code === "string" ? body.code.trim() : ""

    if (!body.cartId || !code) {
        throw customerError(400, "api.cart.giftCardRequired")
    }

    const trustedCartId = assertCartOwnership(event, body.cartId)

    await fetchMedusaJson(
        event,
        `/store/carts/${trustedCartId}/gift-cards`,
        { method: "POST", body: JSON.stringify({ code }) }
    )

    return { success: true }
})
