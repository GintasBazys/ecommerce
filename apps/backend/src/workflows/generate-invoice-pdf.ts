import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk";
import { getOrderDetailWorkflow } from "@medusajs/medusa/core-flows";
import { generateInvoicePdfStep, GenerateInvoicePdfStepInput } from "./steps/generate-invoice-pdf";
import { getOrderInvoiceStep } from "./steps/get-order-invoice";

type WorkflowInput = {
  order_id: string;
};

export const generateInvoicePdfWorkflow = createWorkflow("generate-invoice-pdf", function (input: WorkflowInput) {
  const order = getOrderDetailWorkflow.runAsStep({
    input: {
      order_id: input.order_id,
      fields: [
        "id",
        "status",
        "display_id",
        "created_at",
        "email",
        "currency_code",
        // The language the invoice is written in.
        "locale",
        "total",
        "subtotal",
        "shipping_total",
        "tax_total",
        "discount_total",
        // Gift cards and store credit (loyalty plugin) the order was paid with.
        "credit_lines.*",
        "payment_status",
        "fulfillment_status",
        "payment_collections.*",
        "payment_collections.payments.*",
        "payment_collections.payment_sessions.*",
        "items.*",
        "shipping_address.*",
        "billing_address.*",
        "shipping_methods.*",
      ],
    },
  });

  const invoice = getOrderInvoiceStep({
    order_id: input.order_id,
  });

  const stepInput = transform({ order, invoice }, (data) => ({
    order: data.order,
    items: data.order.items || [],
    invoice_id: data.invoice.id,
  }));

  const { pdf_buffer } = generateInvoicePdfStep(stepInput as unknown as GenerateInvoicePdfStepInput);

  return new WorkflowResponse({ pdf_buffer });
});
