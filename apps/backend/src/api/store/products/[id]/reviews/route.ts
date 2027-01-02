import {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { PRODUCT_REVIEW_MODULE } from "../../../../../modules/product-review"
import ProductReviewModuleService from "../../../../../modules/product-review/service"
import { createStoreListParams } from "../../../../../lib/list-params"

export const GetStoreProductReviewsSchema = createStoreListParams({ limit: 10, maxLimit: 48 })

type GetStoreProductReviewsQuery = z.infer<typeof GetStoreProductReviewsSchema>

// What anyone may read about a review: not whose account wrote it, nor its moderation status.
const PUBLIC_REVIEW_FIELDS = ["id", "title", "content", "rating", "first_name", "last_name", "product_id", "created_at", "updated_at"]

export const GET = async (
  req: MedusaRequest<unknown, GetStoreProductReviewsQuery>,
  res: MedusaResponse
) => {
  const { id } = req.params
  const { limit, offset } = req.validatedQuery

  const reviewModuleService: ProductReviewModuleService = req.scope.resolve(
    PRODUCT_REVIEW_MODULE
  )

  const [reviews, count] = await reviewModuleService.listAndCountReviews(
    {
      product_id: id,
      status: "approved",
    },
    {
      select: PUBLIC_REVIEW_FIELDS,
      take: limit,
      skip: offset,
      order: {
        created_at: "DESC",
      },
    }
  )

  res.json({
    reviews,
    count,
    limit,
    offset,
    average_rating: await reviewModuleService.getAverageRating(id),
  })
}
