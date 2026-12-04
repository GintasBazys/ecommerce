import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { PRODUCT_REVIEW_MODULE } from "../../../../../modules/product-review"
import ProductReviewModuleService from "../../../../../modules/product-review/service"

export const GET = async (
  req: MedusaRequest,
  res: MedusaResponse
) => {
  const { id } = req.params

  const reviewModuleService: ProductReviewModuleService = req.scope.resolve(
    PRODUCT_REVIEW_MODULE
  )

  const reviews = await reviewModuleService.listReviews({
    product_id: id,
    status: "approved",
  })

  res.json({
    average_rating: reviews.length
      ? await reviewModuleService.getAverageRating(id)
      : 0,
  })
}
