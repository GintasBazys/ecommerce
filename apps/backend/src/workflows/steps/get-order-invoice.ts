import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk";
import { INVOICE_MODULE } from "../../modules/invoice-generator";
import { InvoiceStatus } from "../../modules/invoice-generator/models/invoice";
import InvoiceGeneratorService from "../../modules/invoice-generator/service";

export const getOrderInvoiceStep = createStep(
  "get-order-invoice",
  async ({ order_id }: { order_id: string }, { container }) => {
    const service: InvoiceGeneratorService = container.resolve(INVOICE_MODULE);
    let [invoice] = await service.listInvoices({ order_id, status: InvoiceStatus.LATEST });
    let createdInvoice = false;

    if (!invoice) {
      invoice = await service.createInvoices({
        order_id,
        status: InvoiceStatus.LATEST,
        pdf_content: null,
      });
      createdInvoice = true;
    }

    return new StepResponse(invoice, { createdInvoice, invoiceId: invoice.id });
  },
  async (data, { container }) => {
    if (!data?.createdInvoice || !data.invoiceId) {
      return;
    }

    const service: InvoiceGeneratorService = container.resolve(INVOICE_MODULE);
    await service.deleteInvoices(data.invoiceId);
  }
);
