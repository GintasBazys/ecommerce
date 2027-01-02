import { HttpTypes, RemoteQueryFunction } from "@medusajs/framework/types"
import { getTotalVariantAvailability, getVariantAvailability, MedusaError, QueryContext } from "@medusajs/framework/utils"
import { wrapProductsWithTaxPrices } from "@medusajs/medusa/api/store/products/helpers"
import { StoreRequestWithContext } from "@medusajs/medusa/api/store/types"

// The custom store product listings (category products, bestsellers, on sale) load products with query.graph
// instead of Medusa's /store/products route; this does what that route does for language, prices and stock.

type Query = Omit<RemoteQueryFunction, symbol>

// auth_context is set by the optional customer sign-in these routes have in src/api/middlewares.ts.
type StoreRequest = StoreRequestWithContext<unknown, Record<string, unknown>> & { auth_context?: { actor_id?: string } }

// The query string every listing takes. region_id is required: prices depend on it.
export type StoreListingQuery = {
  region_id?: string
  country_code?: string
  province?: string
  limit?: string | number
  offset?: string | number
}

type PriceContext = NonNullable<Awaited<ReturnType<typeof regionPriceContext>>>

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

function nonNegativeInteger(value: string | number | undefined, fallback: number) {
  const parsed = Number(value ?? fallback)

  return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : fallback
}

// The most products one request may price, tax and stock-check. The storefront asks for at most 48.
const MAX_LISTING_LIMIT = 48

// The page a listing asked for: whole, non-negative numbers, the limit capped, the defaults for anything else.
export function listingPage(query: StoreListingQuery, { defaultLimit }: { defaultLimit: number }) {
  return {
    limit: Math.min(nonNegativeInteger(query.limit, defaultLimit), MAX_LISTING_LIMIT),
    offset: nonNegativeInteger(query.offset, 0),
  }
}

// The signed-in customer's groups, whose price lists apply to them. Medusa's own product routes look them up the same way.
async function customerPriceContext(req: StoreRequest, query: Query) {
  const customerId = req.auth_context?.actor_id

  if (!customerId) {
    return {}
  }

  const { data: groups } = await query.graph({
    entity: "customer_group",
    fields: ["id"],
    filters: { customers: { id: customerId } },
  })

  return { customer: { groups: groups.map(({ id }) => ({ id })) } }
}

/**
 * The query.graph context that prices variants in the region (`variants.calculated_price`) for the signed-in
 * customer, or for nobody in particular, or null when the region does not exist. When the region calculates taxes automatically and the country is known, it also sets
 * `req.taxContext`, so listStoreProducts adds tax-inclusive prices.
 */
export async function regionPriceContext(
  req: StoreRequest,
  query: Query,
  { region_id, country_code, province }: StoreListingQuery & { region_id: string }
) {
  const { data: regions } = await query.graph({
    entity: "region",
    fields: ["id", "currency_code", "automatic_taxes"],
    filters: { id: region_id },
  })

  const region = regions[0]
  const currencyCode = region?.currency_code

  if (!currencyCode) {
    return null
  }

  if (region.automatic_taxes && country_code) {
    req.taxContext = {
      taxLineContext: {
        address: {
          country_code: String(country_code),
          ...(province ? { province_code: String(province) } : {}),
        },
        locale: req.locale,
      },
      taxInclusivityContext: {
        automaticTaxes: true,
      },
    }
  }

  return {
    variants: {
      calculated_price: QueryContext({
        region_id: String(region_id),
        currency_code: currencyCode,
        ...(country_code ? { country_code: String(country_code) } : {}),
        ...(await customerPriceContext(req, query)),
      }),
    },
  }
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

export type ListingOrder = Record<string, "ASC" | "DESC">

// Ties are broken by id, so that no product is repeated or skipped between pages.
const NEWEST_FIRST: ListingOrder = { created_at: "DESC", id: "ASC" }
const LISTING_ORDERS = new Map<unknown, ListingOrder>([
  ["-created_at", NEWEST_FIRST],
  ["created_at", { created_at: "ASC", id: "ASC" }],
  ["title", { title: "ASC", id: "ASC" }],
  ["-title", { title: "DESC", id: "ASC" }],
])

// The order a listing asked for, newest first for anything it does not know.
export function listingOrder(value: unknown): ListingOrder {
  return LISTING_ORDERS.get(value) ?? NEWEST_FIRST
}

/**
 * Products with a product card's fields (STORE_PRODUCT_FIELDS), as /store/products would return them: in the
 * request's language, priced with `context` (tax-inclusive where the region needs it), and each stock-managed
 * variant's `inventory_quantity` set to what can be sold (in the publishable key's sales channel when it has
 * exactly one, otherwise across all locations). Only products the store may show (visibleProductFilters).
 * `ids` limits the products; `page.order` sorts them, and without one their order is query.graph's. `count` is the
 * number of matches before pagination.
 */
export async function listStoreProducts(
  req: StoreRequest,
  query: Query,
  { context, ids, page }: { context: PriceContext; ids?: string[]; page?: { limit: number; offset: number; order: ListingOrder } }
) {
  const visible = visibleProductFilters(req)
  const { data, metadata } = await query.graph(
    {
      entity: "product",
      fields: STORE_PRODUCT_FIELDS,
      filters: { ...visible, ...(ids ? { id: ids } : {}) },
      context,
      ...(page ? { pagination: { skip: page.offset, take: page.limit, order: page.order } } : {}),
    },
    { locale: req.locale }
  )
  const products = data as StoreListingProduct[]

  const variants = products.flatMap((product) => product.variants ?? [])
  const variantIds = variants.map((variant) => variant.id).filter((id): id is string => typeof id === "string")

  if (variantIds.length) {
    const salesChannelIds = visible.sales_channels.id
    const salesChannelId = salesChannelIds.length === 1 ? salesChannelIds[0] : undefined

    const availability = salesChannelId
      ? await getVariantAvailability(query, { variant_ids: variantIds, sales_channel_id: salesChannelId })
      : await getTotalVariantAvailability(query, { variant_ids: variantIds })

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
  { context, rankedIds, page }: { context: PriceContext; rankedIds: string[]; page: { limit: number; offset: number } }
) {
  const ids = rankedIds.slice(page.offset, page.offset + page.limit)
  const products = ids.length ? inIdOrder(ids, (await listStoreProducts(req, query, { context, ids })).products) : []

  return { products, count: rankedIds.length }
}
