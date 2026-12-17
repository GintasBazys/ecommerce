import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import { LocalizedHandlesSection } from "../components/localized-handles/localized-handles-section"

const ProductLocalizedHandlesWidget = ({ data }: DetailWidgetProps<AdminProduct>) => (
  <LocalizedHandlesSection entityType="product" entityId={data.id} ownHandle={data.handle} />
)

export const config = defineWidgetConfig({
  zone: "product.details.side.after",
})

export default ProductLocalizedHandlesWidget
