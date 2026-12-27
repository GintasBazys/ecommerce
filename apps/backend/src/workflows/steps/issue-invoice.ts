import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk";
import { loadInvoiceLogo } from "../../lib/invoice-logo";
import { INVOICE_MODULE } from "../../modules/invoice-generator";
import { buildInvoiceContent, type InvoiceContentInput } from "../../modules/invoice-generator/invoice-content";
import InvoiceGeneratorService from "../../modules/invoice-generator/service";

export type IssueInvoiceStepInput = Pick<InvoiceContentInput, "order"> & {
  invoice: InvoiceContentInput["invoice"] & { id: string };
};

// An invoice is issued without its logo rather than not at all.
async function companyLogo(url: string | null, container: MedusaContainer): Promise<string | null> {
  if (!url) {
    return null;
  }

  try {
    return await loadInvoiceLogo(container, url);
  } catch (error) {
    container
      .resolve(ContainerRegistrationKeys.LOGGER)
      .error(`Invoice issued without the company logo: ${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
}

// Writes the invoice for the order. When another request has just done so, that one stays.
export const issueInvoiceStep = createStep("issue-invoice", async ({ order, invoice }: IssueInvoiceStepInput, { container }) => {
  const service: InvoiceGeneratorService = container.resolve(INVOICE_MODULE);
  const config = await service.ensureInvoiceConfig();
  const logo = await companyLogo(config.company_logo, container);

  return new StepResponse(await service.storeContentOnce(invoice.id, buildInvoiceContent({ order, config, logo, invoice })));
});
