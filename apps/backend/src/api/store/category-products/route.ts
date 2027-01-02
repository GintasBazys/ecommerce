import { MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { StoreRequestWithContext } from "@medusajs/medusa/api/store/types"

import { listStoreProducts, StoreListingSchema } from "../../../lib/store-product-listing"

export const GetStoreCategoryProductsSchema = StoreListingSchema.extend({ category_id: z.string().optional() })

export const GET = async (
  req: StoreRequestWithContext<unknown, z.infer<typeof GetStoreCategoryProductsSchema>>,
  res: MedusaResponse
) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { category_id, limit, offset } = req.validatedQuery
  const page = { limit, offset }

  let productIds: string[] | undefined

  if (category_id) {
    const { data: categories } = await query.graph({
      entity: "product_category",
      fields: ["products.id"],
      filters: { id: category_id },
    })
    const categoryProducts: { id?: unknown }[] = categories[0]?.products ?? []

    productIds = [...new Set(categoryProducts.map((product) => product.id).filter((id): id is string => typeof id === "string"))]

    if (!productIds.length) {
      return res.json({ products: [], count: 0, ...page })
    }
  }

  const { products, count } = await listStoreProducts(req, query, { ids: productIds, page })

  return res.json({ products, count, ...page })
}
