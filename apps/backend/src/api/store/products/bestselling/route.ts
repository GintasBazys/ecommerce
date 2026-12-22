import { MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { StoreRequestWithContext } from "@medusajs/medusa/api/store/types"

import { inIdOrder, listingPage, listStoreProducts, regionPriceContext, StoreListingQuery } from "../../../../lib/store-product-listing"

type RankedProductRow = {
  product_id: string
  quantity_sold: string | number
  total_count: string | number
}

export const GET = async (
  req: StoreRequestWithContext<unknown, StoreListingQuery>,
  res: MedusaResponse
) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const pgConnection = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const requestQuery = (req.validatedQuery ?? req.query ?? {}) as StoreListingQuery
  const { region_id } = requestQuery
  const { limit, offset } = listingPage(requestQuery, { defaultLimit: 20 })

  if (!region_id) {
    return res.status(400).json({ message: "region_id is required" })
  }

  // The same products listStoreProducts returns, so the count and every page are right.
  const salesChannelIds = req.publishable_key_context?.sales_channel_ids ?? []
  const rankedProducts = (await pgConnection.raw(
    `
      WITH ranked_products AS (
        SELECT
          oli.product_id,
          SUM(oi.quantity) AS quantity_sold
        FROM order_item oi
        INNER JOIN order_line_item oli ON oi.item_id = oli.id
        INNER JOIN "order" o ON oi.order_id = o.id
        INNER JOIN product p ON oli.product_id = p.id
        WHERE
          oi.deleted_at IS NULL
          AND oli.deleted_at IS NULL
          AND o.deleted_at IS NULL
          AND p.deleted_at IS NULL
          AND p.status = 'published'
          ${
            salesChannelIds.length
              ? `AND EXISTS (
            SELECT 1 FROM product_sales_channel psc
            WHERE psc.product_id = p.id AND psc.deleted_at IS NULL AND psc.sales_channel_id = ANY(?)
          )`
              : ""
          }
          AND o.is_draft_order = false
          AND o.canceled_at IS NULL
          AND o.status != 'canceled'
          AND oli.product_id IS NOT NULL
        GROUP BY oli.product_id
      )
      SELECT
        product_id,
        quantity_sold,
        COUNT(*) OVER() AS total_count
      FROM ranked_products
      ORDER BY quantity_sold DESC, product_id ASC
      LIMIT ?
      OFFSET ?
    `,
    [...(salesChannelIds.length ? [salesChannelIds] : []), limit, offset]
  )) as { rows?: RankedProductRow[] } | RankedProductRow[]

  const rows = Array.isArray(rankedProducts) ? rankedProducts : rankedProducts.rows ?? []

  if (!rows.length) {
    return res.json({ products: [], count: 0, limit, offset })
  }

  const context = await regionPriceContext(req, query, { ...requestQuery, region_id })

  if (!context) {
    return res.status(400).json({ message: "Invalid region_id" })
  }

  const productIds = rows.map((row) => row.product_id)
  const { products } = await listStoreProducts(req, query, { context, ids: productIds })
  const quantitySold = new Map(rows.map((row) => [row.product_id, Number(row.quantity_sold)]))

  return res.json({
    products: inIdOrder(productIds, products).map((product) => ({ ...product, quantity_sold: quantitySold.get(product.id) })),
    count: Number(rows[0]?.total_count ?? 0),
    limit,
    offset,
  })
}
