import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { PRODUCT_REVIEW_MODULE } from "../../modules/product-review"
import ProductReviewModuleService from "../../modules/product-review/service"

export type DeleteReviewStepInput = {
  id: string
}

export const deleteReviewStep = createStep(
  "delete-review",
  async (input: DeleteReviewStepInput, { container }) => {
    const reviewModuleService: ProductReviewModuleService = container.resolve(PRODUCT_REVIEW_MODULE)
    const original = await reviewModuleService.retrieveReview(input.id)

    await reviewModuleService.deleteReviews(input.id)

    return new StepResponse({ id: input.id, deleted: true }, original)
  },
  async (original, { container }) => {
    if (!original) {
      return
    }

    const reviewModuleService: ProductReviewModuleService = container.resolve(PRODUCT_REVIEW_MODULE)

    // Restore the deleted review with its original id and status.
    await reviewModuleService.createReviews({
      id: original.id,
      title: original.title,
      content: original.content,
      rating: original.rating,
      first_name: original.first_name,
      last_name: original.last_name,
      status: original.status,
      product_id: original.product_id,
      customer_id: original.customer_id,
    })
  }
)
