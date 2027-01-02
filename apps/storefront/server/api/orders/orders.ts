import type { OrderDTO } from "@medusajs/types"

import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import { parsePositiveInteger } from "#server/utils/query"

type OrdersResponse = {
    orders?: OrderDTO[]
    count?: number
}

export default defineEventHandler(async (event) => {
    const query = getQuery(event)
    const page = Math.max(1, parsePositiveInteger(query.page, 1))
    // At most the largest page size the account offers (perPageOptions in app/pages/account/orders/index.vue).
    const limit = Math.max(1, Math.min(parsePositiveInteger(query.limit, 10), 50))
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
