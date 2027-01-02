import { authenticate, validateAndTransformQuery } from "@medusajs/framework/http"
import { HttpTypes, RemoteQueryFunction } from "@medusajs/framework/types"
import { getTotalVariantAvailability, getVariantAvailability, MedusaError, QueryContext } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { wrapProductsWithTaxPrices } from "@medusajs/medusa/api/store/products/helpers"
import { StoreRequestWithContext } from "@medusajs/medusa/api/store/types"
import { setPricingContext, setTaxContext } from "@medusajs/medusa/api/utils/middlewares/index"

import { freshStockQuery } from "./fresh-stock-query"
import { createStoreListParams } from "./list-params"

// The custom store product listings (category products, bestsellers, on sale) load products with query.graph
// instead of Medusa's /store/products route; this does what that route does for language, prices and stock.

type Query = Omit<RemoteQueryFunction, symbol>

type StoreRequest = StoreRequestWithContext<unknown, Record<string, unknown>>

// The query string every listing takes. region_id is required: prices depend on it. The fields are fixed
// (STORE_PRODUCT_FIELDS), and so is the order.
export const StoreListingSchema = createStoreListParams({ limit: 20, maxLimit: 48 }).extend({
  region_id: z.string(),
  country_code: z.string().optional(),
  province: z.string().optional(),
})

// What each listing route runs first (src/api/middlewares.ts), as Medusa does for /store/products: prices for the
// region and the signed-in customer's groups, and the tax to add to them. Medusa's price steps run only for a route
// that reads calculated prices, which `defaults` says.
export function storeListingMiddlewares(schema: z.ZodObject) {
  return [
    authenticate("customer", ["session", "bearer"], { allowUnauthenticated: true }),
    validateAndTransformQuery(schema, { defaults: ["*variants.calculated_price"], isList: true }),
    setPricingContext(),
    setTaxContext(),
  ]
}

type Page = { limit: number; offset: number }

type StockVariant = {
  id?: string
  manage_inventory?: boolean
  inventory_quantity?: number
}

type StoreListingProduct = {
  id: string
  variants?: StockVariant[] | null
  [field: string]: unknown
}

// What the storefront's product cards show (apps/storefront/shared/product-card.ts): these listings only feed
// cards. type_id is for the tax lines wrapProductsWithTaxPrices looks up.
const STORE_PRODUCT_FIELDS = [
  "id",
  "title",
  "handle",
  "thumbnail",
  "subtitle",
  "description",
  "metadata",
  "type_id",
  "images.url",
  "variants.id",
  "variants.title",
  "variants.manage_inventory",
  "variants.allow_backorder",
  "variants.calculated_price.*",
]

// The query.graph context that prices variants (`variants.calculated_price`) as setPricingContext found for the request.
export function listingPriceContext(req: StoreRequest) {
  return { variants: { calculated_price: QueryContext({ ...req.pricingContext }) } }
}

// What every store listing may show, as on /store/products: published products sold through the publishable
// key's sales channels. A key without any is refused, with that route's message.
export function visibleProductFilters(req: StoreRequest) {
  const salesChannelIds = req.publishable_key_context?.sales_channel_ids ?? []

  if (!salesChannelIds.length) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Publishable key needs to have a sales channel configured")
  }

  return { status: "published" as const, sales_channels: { id: salesChannelIds } }
}

// Ties are broken by id, so that no product is repeated or skipped between pages.
const NEWEST_FIRST = { created_at: "DESC", id: "ASC" }

/**
 * Products with a product card's fields (STORE_PRODUCT_FIELDS), as /store/products would return them: in the
 * request's language, priced for the request (tax-inclusive where the region needs it), and each stock-managed
 * variant's `inventory_quantity` set to what can be sold (in the publishable key's sales channel when it has
 * exactly one, otherwise across all locations). Only products the store may show (visibleProductFilters).
 * `ids` limits the products; a `page` of them is newest first, and without one their order is query.graph's.
 * `count` is the number of matches before pagination.
 */
export async function listStoreProducts(
  req: StoreRequest,
  query: Query,
  { ids, page }: { ids?: string[]; page?: Page }
) {
  const visible = visibleProductFilters(req)
  const { data, metadata } = await query.graph(
    {
      entity: "product",
      fields: STORE_PRODUCT_FIELDS,
      filters: { ...visible, ...(ids ? { id: ids } : {}) },
      context: listingPriceContext(req),
      ...(page ? { pagination: { skip: page.offset, take: page.limit, order: NEWEST_FIRST } } : {}),
    },
    { locale: req.locale }
  )
  const products = data as StoreListingProduct[]

  const variants = products.flatMap((product) => product.variants ?? [])
  const variantIds = variants.map((variant) => variant.id).filter((id): id is string => typeof id === "string")

  if (variantIds.length) {
    const stockQuery = freshStockQuery(query)
    const salesChannelIds = visible.sales_channels.id
    const salesChannelId = salesChannelIds.length === 1 ? salesChannelIds[0] : undefined

    const availability = salesChannelId
      ? await getVariantAvailability(stockQuery, { variant_ids: variantIds, sales_channel_id: salesChannelId })
      : await getTotalVariantAvailability(stockQuery, { variant_ids: variantIds })

    for (const variant of variants) {
      if (variant.id && variant.manage_inventory) {
        variant.inventory_quantity = availability[variant.id]?.availability ?? 0
      }
    }
  }

  await wrapProductsWithTaxPrices(req, products as unknown as HttpTypes.StoreProduct[])

  return { products, count: metadata?.count ?? products.length }
}

// `products` in the order of `ids`, without the ids no product was found for.
function inIdOrder<T extends { id: string }>(ids: string[], products: T[]) {
  const byId = new Map(products.map((product) => [product.id, product]))

  return ids.flatMap((id) => byId.get(id) ?? [])
}

/**
 * One page of a listing that ranks products itself (bestsellers, on sale): the products of `rankedIds` on `page`,
 * in that order. Rank only products that pass visibleProductFilters: `count` is the number of ranked ids.
 */
export async function listRankedProducts(
  req: StoreRequest,
  query: Query,
  { rankedIds, page }: { rankedIds: string[]; page: Page }
) {
  const ids = rankedIds.slice(page.offset, page.offset + page.limit)
  const products = ids.length ? inIdOrder(ids, (await listStoreProducts(req, query, { ids })).products) : []

  return { products, count: rankedIds.length }
}
