import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk";
import { updateInvoiceConfigStep, UpdateInvoiceConfigStepInput } from "./steps/update-invoice-config";

export const updateInvoiceConfigWorkflow = createWorkflow("update-invoice-config", function (input: UpdateInvoiceConfigStepInput) {
  const invoice_config = updateInvoiceConfigStep(input);

  return new WorkflowResponse({ invoice_config });
});
