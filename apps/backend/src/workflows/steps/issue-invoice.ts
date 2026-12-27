import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk";
import { attempt } from "../../lib/error-reporting";
import { loadInvoiceLogo } from "../../lib/invoice-logo";
import { INVOICE_MODULE } from "../../modules/invoice-generator";
import { buildInvoiceContent, type InvoiceContentInput } from "../../modules/invoice-generator/invoice-content";
import InvoiceGeneratorService from "../../modules/invoice-generator/service";

export type IssueInvoiceStepInput = Pick<InvoiceContentInput, "order"> & {
  invoice: InvoiceContentInput["invoice"] & { id: string };
};

// Writes the invoice for the order. When another request has just done so, that one stays.
export const issueInvoiceStep = createStep("issue-invoice", async ({ order, invoice }: IssueInvoiceStepInput, { container }) => {
  const service: InvoiceGeneratorService = container.resolve(INVOICE_MODULE);
  const config = await service.ensureInvoiceConfig();
  const { company_logo } = config;
  // An invoice is issued without its logo rather than not at all.
  const logo = company_logo
    ? await attempt(container, "Invoice issued without the company logo", () => loadInvoiceLogo(container, company_logo))
    : undefined;

  return new StepResponse(await service.storeContentOnce(invoice.id, buildInvoiceContent({ order, config, logo: logo ?? null, invoice })));
});
