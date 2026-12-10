import type { ReturnRequestResponse } from "~~/shared/returns"

import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import { fetchCustomerOwnedStoreOrder } from "#server/utils/orders"
import {
    fetchReturnReasons,
    fetchReturnShippingOptionId,
    getReturnableItems,
    RETURN_ORDER_FIELDS,
    type ReturnOrder,
    validateReturnRequest
} from "#server/utils/returns"

// The signed-in customer asks to return delivered items. Medusa's POST /store/returns trusts whoever
// holds the order id, so it is storefront-only (apps/backend/src/api/middlewares.ts) and the checks
// happen here: the order is theirs, and each item is delivered, not yet returned and inside the window.
// The return shows in the admin as requested; once staff receive the items there, they refund it from the order.
export default defineEventHandler(async (event): Promise<ReturnRequestResponse> => {
    const [order, body, reasons] = await Promise.all([
        fetchCustomerOwnedStoreOrder<ReturnOrder>(event, event.context.params?.id, RETURN_ORDER_FIELDS),
        readBody<unknown>(event),
        fetchReturnReasons(event)
    ])
    const items = validateReturnRequest(body, getReturnableItems(order), reasons)
    const optionId = await fetchReturnShippingOptionId(event, order.cart?.id)

    const response = await fetchMedusaJson<ReturnRequestResponse>(
        event,
        "/store/returns",
        {
            method: "POST",
            body: JSON.stringify({ order_id: order.id, items, return_shipping: { option_id: optionId } })
        },
        "Could not request the return"
    )

    const created = response.return
    return { return: { id: created.id, display_id: created.display_id ?? null, status: created.status } }
})
