import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk";
import { updateInvoiceConfigStep, UpdateInvoiceConfigStepInput, validateInvoiceLogoStep } from "./steps/update-invoice-config";

export const updateInvoiceConfigWorkflow = createWorkflow("update-invoice-config", function (input: UpdateInvoiceConfigStepInput) {
  validateInvoiceLogoStep(input);
  const invoice_config = updateInvoiceConfigStep(input);

  return new WorkflowResponse({ invoice_config });
});
