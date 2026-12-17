import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { AdminProductCategory, DetailWidgetProps } from "@medusajs/framework/types"
import { LocalizedHandlesSection } from "../components/localized-handles/localized-handles-section"

const CategoryLocalizedHandlesWidget = ({ data }: DetailWidgetProps<AdminProductCategory>) => (
  <LocalizedHandlesSection entityType="product_category" entityId={data.id} ownHandle={data.handle} />
)

export const config = defineWidgetConfig({
  zone: "product_category.details.side.after",
})

export default CategoryLocalizedHandlesWidget
