import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { type StoreReturnQueryResult, toStoreOrderReturns } from "../../../../../lib/return-status"

// The order's returns with what happened to each, for the storefront's order page. Storefront-only
// (src/api/middlewares.ts): the storefront checks the order belongs to the signed-in customer.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "return",
    fields: [
      "id",
      "display_id",
      "status",
      "requested_at",
      "received_at",
      "canceled_at",
      "metadata",
      "items.item_id",
      "items.quantity",
      "items.received_quantity",
    ],
    filters: { order_id: req.params.id },
  })

  res.json({ returns: toStoreOrderReturns(data as StoreReturnQueryResult[]) })
}
