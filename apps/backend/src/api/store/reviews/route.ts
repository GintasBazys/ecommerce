import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { createReviewWorkflow } from "../../../workflows/create-review"

export const PostStoreReviewSchema = z.object({
  title: z.string().trim().max(200).optional(),
  content: z.string().trim().min(1).max(5000),
  rating: z.preprocess(
    (val) => {
      if (val && typeof val === "string") {
        return parseInt(val)
      }
      return val
    },
    z.number().min(1).max(5)
  ),
  product_id: z.string().min(1),
  first_name: z.string().trim().min(1).max(100),
  last_name: z.string().trim().min(1).max(100),
})

type PostStoreReviewReq = z.infer<typeof PostStoreReviewSchema>

export async function POST(
  req: AuthenticatedMedusaRequest<PostStoreReviewReq>,
  res: MedusaResponse
) {
  const input = req.validatedBody

  const { result } = await createReviewWorkflow(req.scope).run({
    input: {
      ...input,
      // Set by the authenticate middleware in middlewares.ts: only signed-in customers can post.
      customer_id: req.auth_context.actor_id,
    },
  })

  res.json(result)
}
