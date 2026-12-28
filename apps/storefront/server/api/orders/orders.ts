import type { OrderDTO } from "@medusajs/types"

import { fetchMedusaJson } from "#server/utils/medusa-proxy"

type OrdersResponse = {
    orders?: OrderDTO[]
    count?: number
}

export default defineEventHandler(async (event) => {
    const query = getQuery(event)
    const pageParam = Array.isArray(query.page) ? query.page[0] : (query.page ?? "1")
    const limitParam = Array.isArray(query.limit) ? query.limit[0] : (query.limit ?? "10")

    const page = Math.max(1, parseInt(String(pageParam), 10) || 1)
    const limit = Math.max(1, parseInt(String(limitParam), 10) || 10)
    const offset = (page - 1) * limit

    const params = new URLSearchParams({
        offset: String(offset),
        limit: String(limit),
        order: "-created_at",
        // Medusa's list defaults leave these out; the account list shows the status, the item count and the total before
        // refunds (getOrderSummary).
        // Only whole relations are allowed on the list route, so `*items` rather than `items.quantity`.
        fields: "+payment_status,+fulfillment_status,*items,*credit_lines"
    })

    const data = await fetchMedusaJson<OrdersResponse>(event, `/store/orders?${params.toString()}`, {
        method: "GET"
    })

    return { orders: data.orders ?? [], total: data.count ?? 0 }
})
