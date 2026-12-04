import { model } from "@medusajs/framework/utils"

const WishlistItem = model
  .define("wishlist_item", {
    id: model.id().primaryKey(),
    customer_id: model.text(),
    product_id: model.text(),
  })
  .indexes([
    {
      on: ["customer_id"],
      name: "IDX_WISHLIST_ITEM_CUSTOMER_ID",
    },
    {
      on: ["product_id"],
      name: "IDX_WISHLIST_ITEM_PRODUCT_ID",
    },
    {
      on: ["customer_id", "product_id"],
      unique: true,
      name: "IDX_WISHLIST_ITEM_CUSTOMER_PRODUCT_UNIQUE",
    },
  ])

export default WishlistItem
