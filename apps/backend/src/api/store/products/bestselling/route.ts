import { MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { StoreRequestWithContext } from "@medusajs/medusa/api/store/types"

import { listingPage, listRankedProducts, regionPriceContext, StoreListingQuery, visibleProductFilters } from "../../../../lib/store-product-listing"

type RankedProductRow = {
  product_id: string
  quantity_sold: string | number
}

export const GET = async (
  req: StoreRequestWithContext<unknown, StoreListingQuery>,
  res: MedusaResponse
) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const pgConnection = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const requestQuery = (req.validatedQuery ?? req.query ?? {}) as StoreListingQuery
  const { region_id } = requestQuery
  const page = listingPage(requestQuery, { defaultLimit: 20 })

  if (!region_id) {
    return res.status(400).json({ message: "region_id is required" })
  }

  const context = await regionPriceContext(req, query, { ...requestQuery, region_id })

  if (!context) {
    return res.status(400).json({ message: "Invalid region_id" })
  }

  // Medusa keeps a row per item for every version of an order, so only the current version's count. Returned units don't.
  const ranking = (await pgConnection.raw(`
    SELECT
      oli.product_id,
      SUM(oi.quantity - oi.return_received_quantity - oi.return_dismissed_quantity) AS quantity_sold
    FROM order_item oi
    INNER JOIN order_line_item oli ON oi.item_id = oli.id
    INNER JOIN "order" o ON oi.order_id = o.id AND oi.version = o.version
    WHERE
      oi.deleted_at IS NULL
      AND oli.deleted_at IS NULL
      AND o.deleted_at IS NULL
      AND o.is_draft_order = false
      AND o.canceled_at IS NULL
      AND o.status != 'canceled'
      AND oli.product_id IS NOT NULL
    GROUP BY oli.product_id
    HAVING SUM(oi.quantity - oi.return_received_quantity - oi.return_dismissed_quantity) > 0
    ORDER BY quantity_sold DESC, product_id ASC
  `)) as { rows: RankedProductRow[] }
  const quantitySold = new Map(ranking.rows.map((row) => [row.product_id, Number(row.quantity_sold)]))
  const soldIds = [...quantitySold.keys()]

  // Drop what the store may not show before paging, so the count and every page are right.
  const { data: visibleProducts } = await query.graph({
    entity: "product",
    fields: ["id"],
    filters: { id: soldIds, ...visibleProductFilters(req) },
  })
  const visibleIds = new Set(visibleProducts.map((product) => product.id))
  const rankedIds = soldIds.filter((id) => visibleIds.has(id))
  const { products, count } = await listRankedProducts(req, query, { context, rankedIds, page })

  return res.json({
    products: products.map((product) => ({ ...product, quantity_sold: quantitySold.get(product.id) })),
    count,
    ...page,
  })
}
