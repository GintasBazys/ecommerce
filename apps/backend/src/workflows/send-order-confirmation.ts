import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { useQueryGraphStep } from "@medusajs/medusa/core-flows"
import { toNotifications } from "../lib/email-query"
import { buildOrderPlacedEmail, ORDER_EMAIL_FIELDS, OrderEmailQueryResult } from "../lib/order-email"
import { createInvoiceAttachmentStep } from "./steps/create-invoice-attachment"
import { sendNotificationStep } from "./steps/send-notification"

// The invoice covers the order at the version it was placed with.
const ORDER_FIELDS = [...ORDER_EMAIL_FIELDS, "version"]

// Emails the order confirmation with the invoice attached (src/subscribers/order-placed.ts). It goes out without the
// invoice when the PDF can't be made.
export const sendOrderConfirmationWorkflow = createWorkflow("send-order-confirmation", ({ id }: { id: string }) => {
  const { data: orders } = useQueryGraphStep({
    entity: "order",
    fields: ORDER_FIELDS,
    filters: { id },
    options: { throwIfKeyNotFound: true },
  })

  const attachments = createInvoiceAttachmentStep({ order_id: id, order_version: orders[0].version })

  // Nothing is sent for an order without an email address.
  const notifications = transform({ orders, attachments }, ({ orders, attachments }) =>
    toNotifications(buildOrderPlacedEmail(orders[0] as OrderEmailQueryResult, { invoiceAttached: attachments.length > 0 }), { attachments })
  )
  return new WorkflowResponse(sendNotificationStep(notifications))
})
