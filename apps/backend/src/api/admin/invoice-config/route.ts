import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { INVOICE_MODULE } from "../../../modules/invoice-generator";
import InvoiceGeneratorService from "../../../modules/invoice-generator/service";
import { updateInvoiceConfigWorkflow } from "../../../workflows/update-invoice-config";

export const PostInvoiceConfigSchema = z.object({
  company_name: z.string().min(1).optional(),
  company_address: z.string().min(1).optional(),
  company_phone: z.string().min(1).optional(),
  company_email: z.string().email().optional(),
  company_logo: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

type PostInvoiceConfigBody = z.infer<typeof PostInvoiceConfigSchema>;

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service: InvoiceGeneratorService = req.scope.resolve(INVOICE_MODULE);
  const invoiceConfig = await service.ensureInvoiceConfig();

  res.status(200).json({ invoice_config: invoiceConfig });
}

export async function POST(req: MedusaRequest<PostInvoiceConfigBody>, res: MedusaResponse) {
  const { result } = await updateInvoiceConfigWorkflow(req.scope).run({
    input: req.validatedBody,
  });

  res.status(200).json(result);
}
