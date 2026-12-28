import { asValue } from "@medusajs/framework/awilix"
import { ContainerRegistrationKeys, createMedusaContainer, serializeError } from "@medusajs/framework/utils"
import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { generateInvoicePdfWorkflow } from "../generate-invoice-pdf"
import { createInvoiceAttachmentStep } from "../steps/create-invoice-attachment"

jest.mock("../generate-invoice-pdf", () => ({ generateInvoicePdfWorkflow: jest.fn() }))

const attach = createWorkflow("test-invoice-attachment", function (input: { order_id: string; order_version: number }) {
  return new WorkflowResponse(createInvoiceAttachmentStep(input))
})

describe("the invoice attached to the order confirmation", () => {
  const generate = jest.fn()
  const logger = { error: jest.fn() }
  const container = createMedusaContainer()
  container.register(ContainerRegistrationKeys.LOGGER, asValue(logger))
  const run = async () => (await attach(container).run({ input: { order_id: "order_1", order_version: 3 } })).result

  beforeEach(() => jest.mocked(generateInvoicePdfWorkflow).mockReturnValue({ run: generate } as never))

  it("is the order's PDF", async () => {
    generate.mockResolvedValue({ result: { pdf_buffer: Buffer.from("%PDF-") } })

    const attachments = await run()

    expect(generate).toHaveBeenCalledWith({ input: { order_id: "order_1", order_version: 3 } })
    expect(attachments).toEqual([
      { filename: "invoice-order_1.pdf", content: Buffer.from("%PDF-").toString("base64"), content_type: "application/pdf", disposition: "attachment" },
    ])
  })

  it("is left out when the PDF can't be made, so the email is still sent", async () => {
    // Failed workflows throw a plain copy of the error.
    generate.mockRejectedValue(serializeError(new Error("Unknown image format")))

    expect(await run()).toEqual([])
    expect(logger.error).toHaveBeenCalledWith(expect.stringContaining("order_1"), expect.objectContaining({ message: "Unknown image format" }))
  })
})
