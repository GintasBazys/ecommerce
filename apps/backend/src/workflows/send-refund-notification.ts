import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { useQueryGraphStep } from "@medusajs/medusa/core-flows"
import { toNotifications } from "../lib/email-query"
import { buildRefundEmail, REFUND_EMAIL_FIELDS, RefundQueryResult } from "../lib/refund-email"
import { applyTranslationsStep } from "./steps/apply-translations"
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

    // The refund reason in the language the order was placed in.
    const locale = transform({ payments }, ({ payments }) => (payments[0] as RefundQueryResult | undefined)?.payment_collection?.order?.locale ?? null)
    const translated = applyTranslationsStep({ records: payments as Record<string, unknown>[], locale })

    // Nothing is sent without a refund, an order or an email address.
    const notifications = transform({ translated }, ({ translated }) => toNotifications(buildRefundEmail(translated[0] as unknown as RefundQueryResult)))
    return new WorkflowResponse(sendNotificationStep(notifications))
  }
)
