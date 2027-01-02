import type { OrderDTO } from "@medusajs/types"

import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import { parseListingPage } from "#server/utils/query"

type OrdersResponse = {
    orders?: OrderDTO[]
    count?: number
}

export default defineEventHandler(async (event) => {
    const query = getQuery(event)
    const pageParam = Array.isArray(query.page) ? query.page[0] : (query.page ?? "1")

    const page = Math.max(1, parseInt(String(pageParam), 10) || 1)
    // The account's largest page size.
    const limit = Math.max(1, parseListingPage(query, { defaultLimit: 10, maxLimit: 50 }).limit)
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
