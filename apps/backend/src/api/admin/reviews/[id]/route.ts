
import { MedusaRequest, MedusaResponse } from "@medusajs/framework"
import { PRODUCT_REVIEW_MODULE } from "../../../../modules/product-review"
import ProductReviewModuleService from "../../../../modules/product-review/service"

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params


  const reviewService: ProductReviewModuleService = req.scope.resolve(PRODUCT_REVIEW_MODULE)

  await reviewService.deleteReviews(id)
  res.json({ 
    id, 
    object: "review", 
    deleted: true 
  })
}