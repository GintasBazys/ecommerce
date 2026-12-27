import { assertCartOwnership } from "#server/utils/cart"
import { genericError } from "#server/utils/errors"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"

// Puts the signed-in customer's store credit (backend loyalty plugin) on the cart, or takes it off (backend
// src/workflows/remove-store-credits-from-cart.ts, which also works once the balance is spent).
// The plugin works out the amount once, from the cart total when it is applied, and does not follow later
// cart changes, so checkout calls this again whenever the total changes. Any store credit already on the
// cart is taken off first, because the plugin measures the new amount against a total that the old one
// has already lowered.
export default defineEventHandler(async (event) => {
    const body = await readBody<{ cartId?: string; use?: boolean }>(event)

    if (!body.cartId || typeof body.use !== "boolean") {
        throw genericError(400)
    }

    const trustedCartId = assertCartOwnership(event, body.cartId)
    const path = `/store/carts/${trustedCartId}/store-credits`

    await fetchMedusaJson(event, path, { method: "DELETE" })

    if (body.use) {
        // No amount: as much of the balance as the cart total takes.
        await fetchMedusaJson(event, path, { method: "POST", body: JSON.stringify({}) })
    }

    return { success: true }
})
