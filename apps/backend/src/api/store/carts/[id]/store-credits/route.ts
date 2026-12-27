import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { removeStoreCreditsFromCartWorkflow } from "../../../../../workflows/remove-store-credits-from-cart"

// Adding store credit is POST on this path, from the loyalty plugin.
export async function DELETE(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const { result } = await removeStoreCreditsFromCartWorkflow(req.scope).run({
    input: {
      cart_id: req.params.id,
      customer_id: req.auth_context.actor_id,
    },
  })

  res.json(result)
}
