import { assertCartOwnership } from "#server/utils/cart"
import { genericError } from "#server/utils/errors"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"

// Puts the signed-in customer's store credit on the cart or takes it off (backend
// src/workflows/set-cart-store-credit.ts). The amount is worked out once, from the cart total at that moment, and does
// not follow later cart changes, so checkout calls this again whenever the total changes.
export default defineEventHandler(async (event) => {
    const body = await readBody<{ cartId?: string; use?: boolean }>(event)

    if (!body.cartId || typeof body.use !== "boolean") {
        throw genericError(400)
    }

    const trustedCartId = assertCartOwnership(event, body.cartId)

    await fetchMedusaJson(event, `/store/carts/${trustedCartId}/use-store-credit`, { method: "POST", body: JSON.stringify({ use: body.use }) })

    return { success: true }
})
