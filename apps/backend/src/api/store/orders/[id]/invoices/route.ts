import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { generateInvoicePdfWorkflow } from "../../../../../workflows/generate-invoice-pdf";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { result } = await generateInvoicePdfWorkflow(req.scope).run({
    input: {
      order_id: req.params.id,
    },
  });

  const buffer = Buffer.from(result.pdf_buffer);

  res.set({
    "Content-Type": "application/pdf",
    "Content-Disposition": `attachment; filename="invoice-${req.params.id}.pdf"`,
    "Content-Length": buffer.length,
  });
  res.send(buffer);
}
