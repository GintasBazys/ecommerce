import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { readReturnMetadata } from "../../../../../lib/return-status"

type ReturnItemRow = { item_id: string; quantity: unknown; received_quantity?: unknown } | null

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

  const returns = data
    .map((orderReturn) => {
      const metadata = readReturnMetadata(orderReturn.metadata as Record<string, unknown> | null)
      return {
        id: orderReturn.id,
        display_id: orderReturn.display_id ?? null,
        status: orderReturn.status,
        requested_at: orderReturn.requested_at ?? null,
        received_at: orderReturn.received_at ?? null,
        canceled_at: orderReturn.canceled_at ?? null,
        label_url: metadata.label_url ?? null,
        label_sent_at: metadata.label_sent_at ?? null,
        ship_by: metadata.ship_by ?? null,
        declined_at: metadata.declined_at ?? null,
        decline_reason: metadata.decline_reason ?? null,
        canceled_by_customer: Boolean(metadata.canceled_by_customer_at),
        items: ((orderReturn.items ?? []) as ReturnItemRow[]).flatMap((item) =>
          item ? [{ item_id: item.item_id, quantity: Number(item.quantity), received_quantity: Number(item.received_quantity ?? 0) }] : []
        ),
      }
    })
    .sort((a, b) => new Date(b.requested_at ?? 0).getTime() - new Date(a.requested_at ?? 0).getTime())

  res.json({ returns })
}
