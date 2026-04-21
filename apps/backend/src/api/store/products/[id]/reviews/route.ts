import {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { PRODUCT_REVIEW_MODULE } from "../../../../../modules/product-review"
import ProductReviewModuleService from "../../../../../modules/product-review/service"
import { createFindParams } from "@medusajs/medusa/api/utils/validators"

export const GetStoreReviewsSchema = createFindParams()

export const GET = async (
  req: MedusaRequest,
  res: MedusaResponse
) => {
  const { id } = req.params

  const reviewModuleService: ProductReviewModuleService = req.scope.resolve(
    PRODUCT_REVIEW_MODULE
  )

  const parsedLimit = Number(req.queryConfig?.pagination?.take ?? req.query.limit ?? 10)
  const parsedOffset = Number(req.queryConfig?.pagination?.skip ?? req.query.offset ?? 0)
  const limit = Number.isFinite(parsedLimit) ? parsedLimit : 10
  const offset = Number.isFinite(parsedOffset) ? parsedOffset : 0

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
