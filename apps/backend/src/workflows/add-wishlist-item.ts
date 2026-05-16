import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { useQueryGraphStep } from "@medusajs/medusa/core-flows"
import { addWishlistItemStep } from "./steps/add-wishlist-item"

export type AddWishlistItemWorkflowInput = {
  customer_id: string
  product_id: string
}

export const addWishlistItemWorkflow = createWorkflow(
  "add-wishlist-item",
  function (input: AddWishlistItemWorkflowInput) {
    useQueryGraphStep({
      entity: "product",
      fields: ["id"],
      filters: {
        id: input.product_id,
      },
      options: {
        throwIfKeyNotFound: true,
      },
    })

    const wishlistItem = addWishlistItemStep(input)

    return new WorkflowResponse({
      wishlist_item: wishlistItem,
    })
  }
)
