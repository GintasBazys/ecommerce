import { MedusaError } from "@medusajs/framework/utils";
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk";
import { readInvoiceLogo } from "../../lib/invoice-logo";
import { INVOICE_MODULE } from "../../modules/invoice-generator";
import InvoiceGeneratorService from "../../modules/invoice-generator/service";

export type UpdateInvoiceConfigStepInput = {
  id?: string;
  company_name?: string;
  company_address?: string;
  company_phone?: string;
  company_email?: string;
  company_logo?: string | null;
  notes?: string | null;
};

// Refuses a logo that invoices could not be printed with.
export const validateInvoiceLogoStep = createStep(
  "validate-invoice-logo",
  async ({ company_logo }: Pick<UpdateInvoiceConfigStepInput, "company_logo">, { container }) => {
    if (!company_logo) {
      return new StepResponse(undefined);
    }

    const service: InvoiceGeneratorService = container.resolve(INVOICE_MODULE);
    if (!(await service.canPrintLogo(await readInvoiceLogo(container, company_logo)))) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "The logo image is damaged or in an unsupported format. Save it again as PNG or JPEG");
    }

    return new StepResponse(undefined);
  }
);

// Applies to invoices issued from now on; the ones already issued keep the details they were issued with.
export const updateInvoiceConfigStep = createStep(
  "update-invoice-config",
  async ({ id, ...updateData }: UpdateInvoiceConfigStepInput, { container }) => {
    const service: InvoiceGeneratorService = container.resolve(INVOICE_MODULE);
    const previous = id ? await service.retrieveInvoiceConfig(id) : await service.ensureInvoiceConfig();
    const invoiceConfig = await service.updateInvoiceConfigs({ id: previous.id, ...updateData });

    return new StepResponse(invoiceConfig, previous);
  },
  async (previous, { container }) => {
    if (!previous) {
      return;
    }

    const service: InvoiceGeneratorService = container.resolve(INVOICE_MODULE);
    await service.updateInvoiceConfigs({
      id: previous.id,
      company_name: previous.company_name,
      company_address: previous.company_address,
      company_phone: previous.company_phone,
      company_email: previous.company_email,
      company_logo: previous.company_logo,
      notes: previous.notes,
    });
  }
);
