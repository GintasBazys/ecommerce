import type {
  AuthenticatedMedusaRequest,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { createFindParams } from "@medusajs/medusa/api/utils/validators"
import { PRODUCT_REVIEW_MODULE } from "../../../modules/product-review"
import ProductReviewModuleService from "../../../modules/product-review/service"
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

export const GetStoreReviewsSchema = createFindParams().merge(
  z.object({
    product_id: z.string().optional(),
  })
)

type PostStoreReviewReq = z.infer<typeof PostStoreReviewSchema>
type GetStoreReviewsQuery = z.infer<typeof GetStoreReviewsSchema>

export async function GET(
  req: MedusaRequest<GetStoreReviewsQuery>,
  res: MedusaResponse
) {
  const { product_id } = req.validatedQuery as GetStoreReviewsQuery

  const reviewModuleService: ProductReviewModuleService = req.scope.resolve(
    PRODUCT_REVIEW_MODULE
  )

  const parsedLimit = Number(req.queryConfig.pagination?.take ?? 20)
  const parsedOffset = Number(req.queryConfig.pagination?.skip ?? 0)
  const limit = Number.isFinite(parsedLimit) ? parsedLimit : 20
  const offset = Number.isFinite(parsedOffset) ? parsedOffset : 0

  const filters: Record<string, unknown> = {
    status: "approved",
  }

  if (product_id) {
    filters.product_id = product_id
  }

  const [reviews, count] = await reviewModuleService.listAndCountReviews(filters, {
    take: limit,
    skip: offset,
    order: {
      created_at: "DESC",
    },
  })

  res.json({
    reviews,
    count,
    limit,
    offset,
    average_rating: product_id
      ? await reviewModuleService.getAverageRating(product_id)
      : 0,
  })
}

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
