import { MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { StoreRequestWithContext } from "@medusajs/medusa/api/store/types"

import { listingOrder, listingPage, listStoreProducts, regionPriceContext, StoreListingQuery } from "../../../lib/store-product-listing"

type CategoryProductsQuery = StoreListingQuery & {
  category_id?: string
  order?: string
}

export const GET = async (
  req: StoreRequestWithContext<unknown, CategoryProductsQuery>,
  res: MedusaResponse
) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const requestQuery = (req.validatedQuery ?? req.query ?? {}) as CategoryProductsQuery
  const { region_id, category_id } = requestQuery
  const page = listingPage(requestQuery, { defaultLimit: 20 })

  if (!region_id) {
    return res.status(400).json({ message: "region_id is required" })
  }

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

  const context = await regionPriceContext(req, query, { ...requestQuery, region_id })

  if (!context) {
    return res.status(400).json({ message: "Invalid region_id" })
  }

  const { products, count } = await listStoreProducts(req, query, {
    context,
    ids: productIds,
    page: { ...page, order: listingOrder(requestQuery.order) },
  })

  return res.json({ products, count, ...page })
}
