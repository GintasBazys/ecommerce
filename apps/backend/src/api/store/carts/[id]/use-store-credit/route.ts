import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { setCartStoreCreditWorkflow } from "../../../../../workflows/set-cart-store-credit"

export const PostStoreCartUseStoreCreditSchema = z.object({
  use: z.boolean(),
})

export type PostStoreCartUseStoreCreditReq = z.infer<typeof PostStoreCartUseStoreCreditSchema>

export async function POST(
  req: AuthenticatedMedusaRequest<PostStoreCartUseStoreCreditReq>,
  res: MedusaResponse
) {
  const { result } = await setCartStoreCreditWorkflow(req.scope).run({
    input: {
      cart_id: req.params.id,
      customer_id: req.auth_context.actor_id,
      use: req.validatedBody.use,
    },
  })

  res.json(result)
}
