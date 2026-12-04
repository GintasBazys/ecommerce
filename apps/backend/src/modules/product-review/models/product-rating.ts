import { model } from "@medusajs/framework/utils"

export const ProductRating = model.define("product_rating", {
  id: model.id().primaryKey(),
  average_rating: model.float()
})