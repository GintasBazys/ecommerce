import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { useQueryGraphStep } from "@medusajs/medusa/core-flows"
import { toNotifications } from "../lib/email-query"
import { buildRefundEmail, REFUND_EMAIL_FIELDS, RefundQueryResult } from "../lib/refund-email"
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
      fields: REFUND_EMAIL_FIELDS,
      filters: { id: payment_id },
      options: { throwIfKeyNotFound: true },
    })

    const notifications = transform({ payments }, ({ payments }) => toNotifications(buildRefundEmail(payments[0] as RefundQueryResult)))

    // A payment that isn't linked to an order, or an order without an email, gives an empty list.
    return new WorkflowResponse(sendNotificationStep(notifications))
  }
)
