import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { WISHLIST_MODULE } from "../../modules/wishlist"
import WishlistModuleService from "../../modules/wishlist/service"

export type AddWishlistItemStepInput = {
  customer_id: string
  product_id: string
}

export const addWishlistItemStep = createStep(
  "add-wishlist-item",
  async (input: AddWishlistItemStepInput, { container }) => {
    const wishlistModuleService: WishlistModuleService = container.resolve(
      WISHLIST_MODULE
    )

    const existingItems = await wishlistModuleService.listWishlistItems({
      customer_id: input.customer_id,
      product_id: input.product_id,
    })

    if (existingItems[0]) {
      return new StepResponse(existingItems[0], null)
    }

    try {
      const wishlistItem = await wishlistModuleService.createWishlistItems(input)

      return new StepResponse(wishlistItem, wishlistItem.id)
    } catch (error) {
      const duplicateMessage = `${(error as Error)?.message || ""}`.toLowerCase()

      if (duplicateMessage.includes("duplicate") || duplicateMessage.includes("unique")) {
        const [wishlistItem] = await wishlistModuleService.listWishlistItems({
          customer_id: input.customer_id,
          product_id: input.product_id,
        })

        if (wishlistItem) {
          return new StepResponse(wishlistItem, null)
        }
      }

      throw error
    }
  },
  async (wishlistItemId, { container }) => {
    if (!wishlistItemId) {
      return
    }

    const wishlistModuleService: WishlistModuleService = container.resolve(
      WISHLIST_MODULE
    )

    try {
      await wishlistModuleService.deleteWishlistItems(wishlistItemId)
    } catch (error) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `Failed to roll back wishlist item ${wishlistItemId}`
      )
    }
  }
)
