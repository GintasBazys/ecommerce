import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import { fetchCustomerOwnedStoreOrder } from "#server/utils/orders"
import { requireMedusaId } from "#server/utils/request"

// The signed-in customer withdraws one of their return requests. The backend route is storefront-only
// and refuses a return of another order, or one whose label was sent or that was already received, declined or canceled.
export default defineEventHandler(async (event) => {
    const returnId = requireMedusaId(event.context.params?.returnId, "return", "api.returns.notFound")
    const order = await fetchCustomerOwnedStoreOrder(event, event.context.params?.id)

    await fetchMedusaJson(
        event,
        `/store/orders/${encodeURIComponent(order.id)}/returns/${encodeURIComponent(returnId)}/cancel`,
        { method: "POST" }
    )

    return { success: true }
})
