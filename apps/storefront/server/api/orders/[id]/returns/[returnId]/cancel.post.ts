import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import { fetchCustomerOwnedStoreOrder } from "#server/utils/orders"
import { parseReturnIdParam } from "#server/utils/returns"

// The signed-in customer withdraws one of their return requests. The backend route is storefront-only
// and refuses a return of another order, or one that was already received, declined or canceled.
export default defineEventHandler(async (event) => {
    const returnId = parseReturnIdParam(event.context.params?.returnId)
    const order = await fetchCustomerOwnedStoreOrder(event, event.context.params?.id)

    await fetchMedusaJson(
        event,
        `/store/orders/${encodeURIComponent(order.id)}/returns/${encodeURIComponent(returnId)}/cancel`,
        { method: "POST" },
        "Could not cancel the return request"
    )

    return { success: true }
})
