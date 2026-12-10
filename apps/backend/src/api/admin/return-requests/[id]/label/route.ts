import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { sendReturnLabelWorkflow } from "../../../../../workflows/review-return"
import { PostAdminReturnLabelSchema } from "../../validators"

// Approves a customer's return request by emailing them the uploaded return label.
export async function POST(req: MedusaRequest<z.infer<typeof PostAdminReturnLabelSchema>>, res: MedusaResponse) {
  const { result } = await sendReturnLabelWorkflow(req.scope).run({
    input: { return_id: req.params.id, label_url: req.validatedBody.label_url },
  })
  res.json(result)
}
