import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk";
import { printInvoice } from "../../modules/invoice-generator/invoice-pdf";

export const printInvoiceStep = createStep("print-invoice", async (invoice: Parameters<typeof printInvoice>[0]) => {
  return new StepResponse(await printInvoice(invoice));
});
