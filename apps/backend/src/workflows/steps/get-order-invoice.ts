import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk";
import { INVOICE_MODULE } from "../../modules/invoice-generator";
import InvoiceGeneratorService from "../../modules/invoice-generator/service";

type GetOrderInvoiceStepInput = {
  order_id: string;
  order_version?: number;
};

// Nothing to undo when a later step fails: deleting the invoice would leave a gap in the numbers, and the next
// attempt uses the same row.
export const getOrderInvoiceStep = createStep(
  "get-order-invoice",
  async ({ order_id, order_version }: GetOrderInvoiceStepInput, { container }) => {
    const service: InvoiceGeneratorService = container.resolve(INVOICE_MODULE);

    return new StepResponse(await service.getOrderInvoice(order_id, order_version));
  }
);
