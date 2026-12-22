import {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { PRODUCT_REVIEW_MODULE } from "../../../../../modules/product-review"
import ProductReviewModuleService from "../../../../../modules/product-review/service"
import { createFindParams } from "@medusajs/medusa/api/utils/validators"

export const GetStoreProductReviewsSchema = createFindParams({ limit: 10 })

type GetStoreProductReviewsQuery = z.infer<typeof GetStoreProductReviewsSchema>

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
