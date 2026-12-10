import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { CreateNotificationDTO } from "@medusajs/framework/types"
import { useQueryGraphStep } from "@medusajs/medusa/core-flows"
import { Templates } from "../lib/email"
import { buildOrderCanceledEmail, ORDER_EMAIL_FIELDS, OrderEmailQueryResult } from "../lib/order-email"
import { sendNotificationStep } from "./steps/send-notification"

// Emails the customer that their order was cancelled (src/subscribers/order-canceled.ts).
export const sendOrderCanceledNotificationWorkflow = createWorkflow(
  "send-order-canceled-notification",
  ({ id }: { id: string }) => {
    const { data: orders } = useQueryGraphStep({
      entity: "order",
      fields: ORDER_EMAIL_FIELDS,
      filters: { id },
      options: { throwIfKeyNotFound: true },
    })

    const notifications = transform({ orders }, ({ orders }): CreateNotificationDTO[] => {
      const email = buildOrderCanceledEmail(orders[0] as unknown as OrderEmailQueryResult)
      return email ? [{ to: email.to, channel: "email", template: Templates.ORDER_CANCELED, data: email.data }] : []
    })

    // An order without an email, or one that opted out of notifications, gives an empty list.
    return new WorkflowResponse(sendNotificationStep(notifications))
  }
)
