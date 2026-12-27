import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { useQueryGraphStep } from "@medusajs/medusa/core-flows"
import { toNotifications } from "../lib/email-query"
import { buildOrderCanceledEmail, ORDER_CANCELED_EMAIL_FIELDS, type OrderCanceledEmailQueryResult } from "../lib/order-email"
import { sendNotificationStep } from "./steps/send-notification"

// Emails the customer that their order was cancelled (src/subscribers/order-canceled.ts).
export const sendOrderCanceledNotificationWorkflow = createWorkflow(
  "send-order-canceled-notification",
  ({ id }: { id: string }) => {
    const { data: orders } = useQueryGraphStep({
      entity: "order",
      fields: ORDER_CANCELED_EMAIL_FIELDS,
      filters: { id },
      options: { throwIfKeyNotFound: true },
    })

    // Nothing is sent for an order without an email address, or one that opted out of notifications.
    const notifications = transform({ orders }, ({ orders }) => toNotifications(buildOrderCanceledEmail(orders[0] as OrderCanceledEmailQueryResult)))
    return new WorkflowResponse(sendNotificationStep(notifications))
  }
)
