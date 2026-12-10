import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { useQueryGraphStep } from "@medusajs/medusa/core-flows"
import { toNotifications } from "../lib/email-query"
import { buildOrderPlacedEmail, ORDER_EMAIL_FIELDS, OrderEmailQueryResult } from "../lib/order-email"
import { generateInvoicePdfWorkflow } from "./generate-invoice-pdf"
import { sendNotificationStep } from "./steps/send-notification"

// Emails the order confirmation with the invoice attached (src/subscribers/order-placed.ts).
export const sendOrderConfirmationWorkflow = createWorkflow("send-order-confirmation", ({ id }: { id: string }) => {
  const { data: orders } = useQueryGraphStep({
    entity: "order",
    fields: ORDER_EMAIL_FIELDS,
    filters: { id },
    options: { throwIfKeyNotFound: true },
  })

  const { pdf_buffer } = generateInvoicePdfWorkflow.runAsStep({ input: { order_id: id } })

  // Nothing is sent for an order without an email address.
  const notifications = transform({ orders, pdf_buffer, id }, ({ orders, pdf_buffer, id }) =>
    toNotifications(buildOrderPlacedEmail(orders[0] as OrderEmailQueryResult), {
      attachments: [
        {
          filename: `invoice-${id}.pdf`,
          content: Buffer.from(pdf_buffer).toString("base64"),
          content_type: "application/pdf",
          disposition: "attachment",
        },
      ],
    })
  )
  return new WorkflowResponse(sendNotificationStep(notifications))
})
