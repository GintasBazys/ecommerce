import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk";
import { INVOICE_MODULE } from "../../modules/invoice-generator";
import { InvoiceStatus } from "../../modules/invoice-generator/models/invoice";
import InvoiceGeneratorService from "../../modules/invoice-generator/service";

export const updateInvoicesStep = createStep(
  "update-invoices",
  async (input: { selector: { order_id: string }; data: { status: InvoiceStatus; pdf_content?: Record<string, unknown> | null } }, { container }) => {
    const service: InvoiceGeneratorService = container.resolve(INVOICE_MODULE);
    const previous = await service.listInvoices(input.selector);

    if (!previous.length) {
      return new StepResponse([], []);
    }

    const invoices = await service.updateInvoices({
      selector: input.selector,
      data: input.data,
    });

    return new StepResponse(invoices, previous);
  },
  async (previous, { container }) => {
    if (!previous?.length) {
      return;
    }

    const service: InvoiceGeneratorService = container.resolve(INVOICE_MODULE);
    await service.updateInvoices(
      previous.map((invoice) => ({
        id: invoice.id,
        status: invoice.status,
        pdf_content: invoice.pdf_content,
      }))
    );
  }
);
