import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { CreateNotificationDTO } from "@medusajs/framework/types"
import { useQueryGraphStep } from "@medusajs/medusa/core-flows"
import { buildRefundEmail, ORDER_REFUNDED_TEMPLATE, RefundQueryResult } from "../lib/refund-email"
import { sendNotificationStep } from "./steps/send-notification"

type WorkflowInput = {
  payment_id: string
}

// Emails the customer about the newest refund on a payment (see src/subscribers/payment-refunded.ts).
export const sendRefundNotificationWorkflow = createWorkflow(
  "send-refund-notification",
  ({ payment_id }: WorkflowInput) => {
    const { data: payments } = useQueryGraphStep({
      entity: "payment",
      fields: [
        "id",
        "refunds.id",
        "refunds.amount",
        "refunds.created_at",
        "refunds.refund_reason.label",
        "payment_collection.order.id",
        "payment_collection.order.display_id",
        "payment_collection.order.email",
        "payment_collection.order.currency_code",
        "payment_collection.order.total",
        "payment_collection.order.customer.first_name",
        "payment_collection.order.shipping_address.first_name",
        "payment_collection.order.payment_collections.refunded_amount",
      ],
      filters: { id: payment_id },
      options: { throwIfKeyNotFound: true },
    })

    const notifications = transform({ payments }, ({ payments }): CreateNotificationDTO[] => {
      const email = buildRefundEmail(payments[0] as RefundQueryResult)
      return email ? [{ to: email.to, channel: "email", template: ORDER_REFUNDED_TEMPLATE, data: email.data }] : []
    })

    // A payment that isn't linked to an order, or an order without an email, gives an empty list.
    return new WorkflowResponse(sendNotificationStep(notifications))
  }
)
