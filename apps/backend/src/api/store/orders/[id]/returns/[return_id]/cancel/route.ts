import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { cancelCustomerReturnWorkflow } from "../../../../../../../workflows/review-return"

// The customer withdraws a return request. Storefront-only (src/api/middlewares.ts): the storefront
// checks the order belongs to the signed-in customer, and the workflow that the return is the order's.
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { result } = await cancelCustomerReturnWorkflow(req.scope).run({
    input: { return_id: req.params.return_id, order_id: req.params.id },
  })
  res.json(result)
}
