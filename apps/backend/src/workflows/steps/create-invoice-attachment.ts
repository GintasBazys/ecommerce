import type { Attachment } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { asError } from "../../lib/error-reporting"
import { generateInvoicePdfWorkflow } from "../generate-invoice-pdf"

// The order's invoice as an email attachment, or none when it can't be made: the email matters more. The invoice
// workflow runs on its own here so that a later failure to send doesn't undo it.
export const createInvoiceAttachmentStep = createStep(
  "create-invoice-attachment",
  async ({ order_id }: { order_id: string }, { container }) => {
    try {
      const { result } = await generateInvoicePdfWorkflow(container).run({ input: { order_id } })
      const attachments: Attachment[] = [
        {
          filename: `invoice-${order_id}.pdf`,
          content: Buffer.from(result.pdf_buffer).toString("base64"),
          content_type: "application/pdf",
          disposition: "attachment",
        },
      ]
      return new StepResponse(attachments)
    } catch (error) {
      container
        .resolve(ContainerRegistrationKeys.LOGGER)
        .error(`Could not make the invoice of order ${order_id} for its confirmation email`, asError(error) as Error)
      return new StepResponse<Attachment[]>([])
    }
  }
)
