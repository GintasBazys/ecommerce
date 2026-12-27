import { assertCartOwnership, readChangedCart } from "#server/utils/cart"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"

export default defineEventHandler(async (event) => {
    const body = await readBody<{ cartId: string }>(event)

    const trustedCartId = assertCartOwnership(event, body?.cartId)

    await fetchMedusaJson(
        event,
        `/store/carts/${trustedCartId}/customer`,
        { method: "POST" }
    )

    return { cart: await readChangedCart(event, trustedCartId) }
})
