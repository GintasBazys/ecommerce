import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk";
import { readInvoiceLogo } from "../../lib/invoice-logo";
import { INVOICE_MODULE } from "../../modules/invoice-generator";
import InvoiceGeneratorService, { type InvoiceContentInput } from "../../modules/invoice-generator/service";

export type GenerateInvoicePdfStepInput = Omit<InvoiceContentInput, "logo"> & {
  invoice_id: string;
};

// An invoice is issued without its logo rather than not at all.
async function companyLogo(service: InvoiceGeneratorService, container: MedusaContainer): Promise<string | null> {
  const { company_logo } = await service.ensureInvoiceConfig();
  if (!company_logo) {
    return null;
  }

  try {
    return await readInvoiceLogo(container, company_logo);
  } catch (error) {
    container
      .resolve(ContainerRegistrationKeys.LOGGER)
      .error(`Invoice issued without the company logo: ${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
}

export const generateInvoicePdfStep = createStep(
  "generate-invoice-pdf",
  async ({ invoice_id, order, items }: GenerateInvoicePdfStepInput, { container }) => {
    const service: InvoiceGeneratorService = container.resolve(INVOICE_MODULE);
    let invoice = await service.retrieveInvoice(invoice_id);

    if (!invoice.pdf_content) {
      invoice = await service.issueInvoice(invoice_id, { order, items, logo: await companyLogo(service, container) });
    }

    return new StepResponse({ pdf_buffer: await service.printInvoice(invoice) });
  }
);
