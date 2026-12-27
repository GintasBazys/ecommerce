import type { Attachment, MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { asError } from "../../lib/error-reporting"
import { generateInvoicePdfWorkflow } from "../generate-invoice-pdf"

/** The order's invoice as an email attachment. The PDF is the same every time, so an email can be sent again with it. */
export async function invoiceAttachment(container: MedusaContainer, input: { order_id: string; order_version?: number }): Promise<Attachment> {
  const { result } = await generateInvoicePdfWorkflow(container).run({ input })
  return {
    filename: `invoice-${input.order_id}.pdf`,
    content: Buffer.from(result.pdf_buffer).toString("base64"),
    content_type: "application/pdf",
    disposition: "attachment",
  }
}

// The invoice to attach to the order confirmation, or none when it can't be made: the email matters more. The invoice
// workflow runs on its own here so that a later failure to send doesn't undo it.
export const createInvoiceAttachmentStep = createStep(
  "create-invoice-attachment",
  async (input: { order_id: string; order_version: number }, { container }) => {
    try {
      return new StepResponse([await invoiceAttachment(container, input)])
    } catch (error) {
      container
        .resolve(ContainerRegistrationKeys.LOGGER)
        .error(`Could not make the invoice of order ${input.order_id} for its confirmation email`, asError(error))
      return new StepResponse<Attachment[]>([])
    }
  }
)
