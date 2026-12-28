import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { useQueryGraphStep } from "@medusajs/medusa/core-flows"
import { ORDER_CANCELED_REFERENCE } from "../lib/canceled-order-credit"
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

    // What the cancel gave back (src/workflows/hooks/order-canceled.ts), which is done before its event is sent.
    const { data: credits } = useQueryGraphStep({
      entity: "account_transaction",
      fields: ["amount"],
      filters: { type: "credit", reference: ORDER_CANCELED_REFERENCE, reference_id: id },
    }).config({ name: "get-returned-credit" })

    // Nothing is sent for an order without an email address, or one that opted out of notifications.
    const notifications = transform({ orders, credits }, ({ orders, credits }) =>
      toNotifications(buildOrderCanceledEmail(orders[0] as OrderCanceledEmailQueryResult, credits))
    )
    return new WorkflowResponse(sendNotificationStep(notifications))
  }
)
