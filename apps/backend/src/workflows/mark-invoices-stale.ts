import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk";
import { InvoiceStatus } from "../modules/invoice-generator/models/invoice";
import { updateInvoicesStep } from "./steps/update-invoices";

export const markInvoicesStaleWorkflow = createWorkflow("mark-invoices-stale", function (input: { order_id: string }) {
  const invoices = updateInvoicesStep({
    selector: {
      order_id: input.order_id,
    },
    data: {
      status: InvoiceStatus.STALE,
      pdf_content: null,
    },
  });

  return new WorkflowResponse({ invoices });
});
