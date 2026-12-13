import { assertCartOwnership } from "#server/utils/cart"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import { API_ERROR_MESSAGES } from "~~/shared/api-errors"

// Puts the signed-in customer's store credit (backend loyalty plugin) on the cart, or takes it off.
// The plugin works out the amount once, from the cart total when it is applied, and does not follow later
// cart changes, so checkout calls this again whenever the total changes. Any store credit already on the
// cart is taken off first, because the plugin measures the new amount against a total that the old one
// has already lowered.
export default defineEventHandler(async (event) => {
    const body = await readBody<{ cartId?: string; use?: boolean }>(event)

    if (!body.cartId || typeof body.use !== "boolean") {
        throw createError({ statusCode: 400, statusMessage: API_ERROR_MESSAGES.invalidRequest })
    }

    const trustedCartId = assertCartOwnership(event, body.cartId)
    const path = `/store/carts/${trustedCartId}/store-credits`

    // An amount of 0 removes the cart's store credit and adds none.
    await fetchMedusaJson(event, path, { method: "POST", body: JSON.stringify({ amount: 0 }) }, "Could not update your store credit.")

    if (body.use) {
        // No amount: as much of the balance as the cart total takes.
        await fetchMedusaJson(event, path, { method: "POST", body: JSON.stringify({}) }, "Could not apply your store credit.")
    }

    return { success: true }
})
