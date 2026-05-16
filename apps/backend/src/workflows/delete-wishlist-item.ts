import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { deleteWishlistItemStep } from "./steps/delete-wishlist-item"

export type DeleteWishlistItemWorkflowInput = {
  id: string
  customer_id: string
}

export const deleteWishlistItemWorkflow = createWorkflow(
  "delete-wishlist-item",
  function (input: DeleteWishlistItemWorkflowInput) {
    const wishlistItem = deleteWishlistItemStep(input)

    return new WorkflowResponse({
      wishlist_item: wishlistItem,
    })
  }
)
