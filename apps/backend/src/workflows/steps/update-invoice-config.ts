import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk";
import { INVOICE_MODULE } from "../../modules/invoice-generator";
import { InvoiceStatus } from "../../modules/invoice-generator/models/invoice";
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

export const updateInvoiceConfigStep = createStep(
  "update-invoice-config",
  async ({ id, ...updateData }: UpdateInvoiceConfigStepInput, { container }) => {
    const service: InvoiceGeneratorService = container.resolve(INVOICE_MODULE);
    const previous = id ? await service.retrieveInvoiceConfig(id) : await service.ensureInvoiceConfig();
    const previousInvoices = await service.listInvoices();

    const invoiceConfig = await service.updateInvoiceConfigs({
      id: previous.id,
      ...updateData,
    });

    if (previousInvoices.length) {
      await service.updateInvoices(
        previousInvoices.map((invoice) => ({
          id: invoice.id,
          status: InvoiceStatus.STALE,
          pdf_content: null,
        }))
      );
    }

    return new StepResponse(invoiceConfig, { previous, previousInvoices });
  },
  async (rollbackData, { container }) => {
    if (!rollbackData?.previous) {
      return;
    }

    const service: InvoiceGeneratorService = container.resolve(INVOICE_MODULE);
    await service.updateInvoiceConfigs({
      id: rollbackData.previous.id,
      company_name: rollbackData.previous.company_name,
      company_address: rollbackData.previous.company_address,
      company_phone: rollbackData.previous.company_phone,
      company_email: rollbackData.previous.company_email,
      company_logo: rollbackData.previous.company_logo,
      notes: rollbackData.previous.notes,
    });

    if (rollbackData.previousInvoices.length) {
      await service.updateInvoices(
        rollbackData.previousInvoices.map((invoice) => ({
          id: invoice.id,
          status: invoice.status,
          pdf_content: invoice.pdf_content,
        }))
      );
    }
  }
);
