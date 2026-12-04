import { OrderDTO, OrderLineItemDTO } from "@medusajs/framework/types";
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk";
import { INVOICE_MODULE } from "../../modules/invoice-generator";
import InvoiceGeneratorService from "../../modules/invoice-generator/service";

export type GenerateInvoicePdfStepInput = {
  order: OrderDTO;
  items: OrderLineItemDTO[];
  invoice_id: string;
};

export const generateInvoicePdfStep = createStep(
  "generate-invoice-pdf",
  async (input: GenerateInvoicePdfStepInput, { container }) => {
    const service: InvoiceGeneratorService = container.resolve(INVOICE_MODULE);
    const previous = await service.retrieveInvoice(input.invoice_id);
    const pdfBuffer = await service.generatePdf(input);

    return new StepResponse({ pdf_buffer: pdfBuffer }, previous);
  },
  async (previous, { container }) => {
    if (!previous) {
      return;
    }

    const service: InvoiceGeneratorService = container.resolve(INVOICE_MODULE);
    await service.updateInvoices({
      id: previous.id,
      pdf_content: previous.pdf_content,
    });
  }
);
