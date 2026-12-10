import type { OrderReturnsResponse } from "~~/shared/returns"

import { fetchCustomerOwnedStoreOrder } from "#server/utils/orders"
import { fetchOrderReturns, fetchReturnReasons, getReturnableItems, RETURN_ORDER_FIELDS, type ReturnOrder } from "#server/utils/returns"

// For the signed-in customer's order: what they can still return, the reasons they can give, and
// what happened to their earlier requests.
export default defineEventHandler(async (event): Promise<OrderReturnsResponse> => {
    const order = await fetchCustomerOwnedStoreOrder<ReturnOrder>(event, event.context.params?.id, RETURN_ORDER_FIELDS)
    const [reasons, returns] = await Promise.all([fetchReturnReasons(event), fetchOrderReturns(event, order.id)])

    return { items: getReturnableItems(order), reasons, returns }
})
