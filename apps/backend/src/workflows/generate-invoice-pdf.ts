import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk";
import { useQueryGraphStep } from "@medusajs/medusa/core-flows";
import { generateInvoicePdfStep, GenerateInvoicePdfStepInput } from "./steps/generate-invoice-pdf";
import { getOrderInvoiceStep } from "./steps/get-order-invoice";

type WorkflowInput = {
  order_id: string;
};

export const generateInvoicePdfWorkflow = createWorkflow("generate-invoice-pdf", function (input: WorkflowInput) {
  const { data: orders } = useQueryGraphStep({
    entity: "order",
    fields: [
      "id",
      "display_id",
      "created_at",
      "email",
      "currency_code",
      "total",
      "subtotal",
      "shipping_total",
      "tax_total",
      "discount_total",
      "payment_status",
      "fulfillment_status",
      "items.*",
      "shipping_address.*",
      "billing_address.*",
      "shipping_methods.*",
    ],
    filters: {
      id: input.order_id,
    },
    options: {
      throwIfKeyNotFound: true,
    },
  }).config({ name: "query-order-for-invoice" });

  const invoice = getOrderInvoiceStep({
    order_id: input.order_id,
  });

  const stepInput = transform({ orders, invoice }, (data) => ({
    order: data.orders[0],
    items: data.orders[0].items || [],
    invoice_id: data.invoice.id,
  }));

  const { pdf_buffer } = generateInvoicePdfStep(stepInput as unknown as GenerateInvoicePdfStepInput);

  return new WorkflowResponse({ pdf_buffer });
});
