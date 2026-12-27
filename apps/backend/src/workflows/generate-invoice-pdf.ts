import { createWorkflow, transform, when, WorkflowResponse } from "@medusajs/framework/workflows-sdk";
import { getOrderDetailWorkflow, useQueryGraphStep } from "@medusajs/medusa/core-flows";
import { ORDER_TOTAL_FIELDS } from "../lib/order-totals";
import { getOrderInvoiceStep } from "./steps/get-order-invoice";
import { issueInvoiceStep, type IssueInvoiceStepInput } from "./steps/issue-invoice";
import { printInvoiceStep } from "./steps/print-invoice";

const INVOICE_ORDER_FIELDS = [
  "id",
  "display_id",
  "created_at",
  "email",
  "currency_code",
  // The language the invoice is written in.
  "locale",
  ...ORDER_TOTAL_FIELDS,
  "payment_collections.payments.provider_id",
  "payment_collections.payment_sessions.provider_id",
  "items.*",
  "shipping_address.*",
  "billing_address.*",
  "shipping_methods.*",
];

type WorkflowInput = {
  order_id: string;
  /**
   * The order's version when it was placed, from the confirmation email, which is sent right then. Only the first call
   * uses it; left out, the invoice covers version 1.
   */
  order_version?: number;
};

// The invoice of an order as a PDF: issued on the first call for what was ordered, the same document on every later one.
export const generateInvoicePdfWorkflow = createWorkflow("generate-invoice-pdf", function (input: WorkflowInput) {
  // An unknown order must not use up an invoice number.
  useQueryGraphStep({
    entity: "order",
    fields: ["id"],
    filters: { id: input.order_id },
    options: { throwIfKeyNotFound: true },
  });
  const invoice = getOrderInvoiceStep(input);

  const issued = when({ invoice }, ({ invoice }) => !invoice.pdf_content).then(() => {
    const order = getOrderDetailWorkflow.runAsStep({
      input: {
        order_id: input.order_id,
        version: invoice.order_version,
        fields: INVOICE_ORDER_FIELDS,
      },
    });

    return issueInvoiceStep({ order, invoice } as unknown as IssueInvoiceStepInput);
  });

  return new WorkflowResponse({ pdf_buffer: printInvoiceStep(transform({ invoice, issued }, ({ invoice, issued }) => issued ?? invoice)) });
});
