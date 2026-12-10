import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { CreateNotificationDTO } from "@medusajs/framework/types"
import { useQueryGraphStep } from "@medusajs/medusa/core-flows"
import { Templates } from "../lib/email"
import { buildOrderPlacedEmail, ORDER_EMAIL_FIELDS, OrderEmailQueryResult } from "../lib/order-email"
import { generateInvoicePdfWorkflow } from "./generate-invoice-pdf"
import { sendNotificationStep } from "./steps/send-notification"

type WorkflowInput = {
  id: string
}

// Emails the order confirmation with the invoice attached (src/subscribers/order-placed.ts).
export const sendOrderConfirmationWorkflow = createWorkflow("send-order-confirmation", ({ id }: WorkflowInput) => {
  const { data: orders } = useQueryGraphStep({
    entity: "order",
    fields: ORDER_EMAIL_FIELDS,
    filters: { id },
    options: { throwIfKeyNotFound: true },
  })

  const { pdf_buffer } = generateInvoicePdfWorkflow.runAsStep({
    input: {
      order_id: id,
    },
  })

  const notifications = transform({ orders, pdf_buffer }, ({ orders, pdf_buffer }): CreateNotificationDTO[] => {
    const order = orders[0] as unknown as OrderEmailQueryResult
    const email = buildOrderPlacedEmail(order)
    return email
      ? [
          {
            to: email.to,
            channel: "email",
            template: Templates.ORDER_PLACED,
            data: email.data,
            attachments: [
              {
                filename: `invoice-${order.id}.pdf`,
                content: Buffer.from(pdf_buffer).toString("base64"),
                content_type: "application/pdf",
                disposition: "attachment",
              },
            ],
          },
        ]
      : []
  })

  // An order without an email gives an empty list, and nothing is sent.
  return new WorkflowResponse(sendNotificationStep(notifications))
})
