import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { CreateNotificationDTO } from "@medusajs/framework/types"
import { useQueryGraphStep } from "@medusajs/medusa/core-flows"
import { buildReturnEmail, ReturnEmailTemplate, ReturnQueryResult } from "../lib/return-email"
import { sendNotificationStep } from "./steps/send-notification"

type WorkflowInput = {
  return_id: string
  template: ReturnEmailTemplate
}

// Emails the customer about a return: requested and received (src/subscribers/), label sent and
// declined (src/workflows/review-return.ts).
export const sendReturnNotificationWorkflow = createWorkflow(
  "send-return-notification",
  ({ return_id, template }: WorkflowInput) => {
    const { data: returns } = useQueryGraphStep({
      entity: "return",
      fields: [
        "id",
        "display_id",
        "requested_at",
        "received_at",
        "metadata",
        "items.id",
        "items.quantity",
        "items.received_quantity",
        "items.damaged_quantity",
        "items.note",
        "items.reason.label",
        "items.item.title",
        "items.item.product_title",
        "items.item.variant_title",
        "items.item.thumbnail",
        "order.id",
        "order.display_id",
        "order.email",
        "order.currency_code",
        "order.customer.first_name",
        "order.shipping_address.first_name",
        "order.payment_collections.refunded_amount",
      ],
      filters: { id: return_id },
      options: { throwIfKeyNotFound: true },
    })

    const notifications = transform({ returns, template }, ({ returns, template }): CreateNotificationDTO[] => {
      const email = buildReturnEmail(returns[0] as ReturnQueryResult)
      return email ? [{ to: email.to, channel: "email", template, data: email.data }] : []
    })

    // An order without an email gives an empty list, and nothing is sent.
    return new WorkflowResponse(sendNotificationStep(notifications))
  }
)
