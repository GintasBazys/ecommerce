import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { WISHLIST_MODULE } from "../../modules/wishlist"
import WishlistModuleService from "../../modules/wishlist/service"

export type DeleteWishlistItemStepInput = {
  id: string
  customer_id: string
}

export const deleteWishlistItemStep = createStep(
  "delete-wishlist-item",
  async (input: DeleteWishlistItemStepInput, { container }) => {
    const wishlistModuleService: WishlistModuleService = container.resolve(
      WISHLIST_MODULE
    )

    const wishlistItem = await wishlistModuleService.retrieveWishlistItem(input.id)

    if (wishlistItem.customer_id !== input.customer_id) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Wishlist item does not belong to the authenticated customer"
      )
    }

    await wishlistModuleService.deleteWishlistItems(input.id)

    return new StepResponse(wishlistItem, wishlistItem)
  },
  async (wishlistItem, { container }) => {
    if (!wishlistItem) {
      return
    }

    const wishlistModuleService: WishlistModuleService = container.resolve(
      WISHLIST_MODULE
    )

    await wishlistModuleService.createWishlistItems({
      customer_id: wishlistItem.customer_id,
      product_id: wishlistItem.product_id,
    })
  }
)
