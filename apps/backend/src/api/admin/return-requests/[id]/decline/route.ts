import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { declineReturnWorkflow } from "../../../../../workflows/review-return"
import { PostAdminDeclineReturnSchema } from "../../validators"

// Declines a customer's return request and emails them the reason.
export async function POST(req: MedusaRequest<z.infer<typeof PostAdminDeclineReturnSchema>>, res: MedusaResponse) {
  const { result } = await declineReturnWorkflow(req.scope).run({
    input: { return_id: req.params.id, reason: req.validatedBody.reason },
  })
  res.json(result)
}
