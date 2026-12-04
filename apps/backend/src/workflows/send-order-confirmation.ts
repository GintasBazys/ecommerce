  import { 
    createWorkflow, 
    transform,
    WorkflowResponse,
  } from "@medusajs/framework/workflows-sdk"
  import { CreateNotificationDTO } from "@medusajs/framework/types"
  import { useQueryGraphStep } from "@medusajs/medusa/core-flows"
  import { generateInvoicePdfWorkflow } from "./generate-invoice-pdf"
  import { sendNotificationStep } from "./steps/send-notification"
  
  type WorkflowInput = {
    id: string
  }
  
  export const sendOrderConfirmationWorkflow = createWorkflow(
    "send-order-confirmation",
    ({ id }: WorkflowInput) => {
      const { data: orders } = useQueryGraphStep({
        entity: "order",
        fields: [
          "id",
          "display_id",
          "email",
          "currency_code",
          "total",
          "items.*",
          "shipping_address.*",
          "billing_address.*",
          "shipping_methods.*",
          "customer.*",
          "total",
          "subtotal",
          "discount_total",
          "shipping_total",
          "tax_total",
          "item_subtotal",
          "item_total",
          "item_tax_total",
        ],
        filters: {
          id,
        },
      })
      
      const { pdf_buffer } = generateInvoicePdfWorkflow.runAsStep({
        input: {
          order_id: id,
        },
      })

      const notifications = transform(
        { orders, pdf_buffer },
        (data): CreateNotificationDTO[] => [{
          to: data.orders[0].email!,
          channel: "email",
          template: "order-placed",
          data: {
            order: data.orders[0],
          },
          attachments: [
            {
              filename: `invoice-${data.orders[0].id}.pdf`,
              content: Buffer.from(data.pdf_buffer).toString("base64"),
              content_type: "application/pdf",
              disposition: "attachment",
            },
          ],
        }]
      )

      const notification = sendNotificationStep(notifications)
  
      return new WorkflowResponse(notification)
    }
  )
