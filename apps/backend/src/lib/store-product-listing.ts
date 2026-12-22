import { HttpTypes, RemoteQueryFunction } from "@medusajs/framework/types"
import { getTotalVariantAvailability, getVariantAvailability, QueryContext } from "@medusajs/framework/utils"
import { wrapProductsWithTaxPrices } from "@medusajs/medusa/api/store/products/helpers"
import { StoreRequestWithContext } from "@medusajs/medusa/api/store/types"

// The custom store product listings (category products, bestsellers, on sale) load products with query.graph
// instead of Medusa's /store/products route; this does what that route does for language, prices and stock.

type Query = Omit<RemoteQueryFunction, symbol>

type StoreRequest = StoreRequestWithContext<unknown, Record<string, unknown>>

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

// The page a listing asked for: whole, non-negative numbers, the defaults for anything else.
export function listingPage(query: StoreListingQuery, { defaultLimit, maxLimit = Infinity }: { defaultLimit: number; maxLimit?: number }) {
  return {
    limit: Math.min(nonNegativeInteger(query.limit, defaultLimit), maxLimit),
    offset: nonNegativeInteger(query.offset, 0),
  }
}

/**
 * The query.graph context that prices variants in the region (`variants.calculated_price`), or null when the
 * region does not exist. When the region calculates taxes automatically and the country is known, it also sets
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
      }),
    },
  }
}

// What every store listing may show, as on /store/products: published products sold through the publishable
// key's sales channels.
export function visibleProductFilters(req: StoreRequest) {
  const salesChannelIds = req.publishable_key_context?.sales_channel_ids ?? []

  return {
    status: "published" as const,
    ...(salesChannelIds.length ? { sales_channels: { id: salesChannelIds } } : {}),
  }
}

// The ids of every product a store listing may show, for a listing that picks them itself (bestsellers).
export async function visibleProductIds(req: StoreRequest, query: Query): Promise<string[]> {
  const { data } = await query.graph({ entity: "product", fields: ["id"], filters: visibleProductFilters(req) })

  return (data as { id: string }[]).map((product) => product.id)
}

/**
 * Products with a product card's fields (STORE_PRODUCT_FIELDS), as /store/products would return them: in the
 * request's language, priced with `context` (tax-inclusive
 * where the region needs it), and each stock-managed variant's `inventory_quantity` set to what can be sold (in
 * the publishable key's sales channel when it has exactly one, otherwise across all locations). Only products the
 * store may show (visibleProductFilters). `ids` limits the products; their order is query.graph's. `count` is the number of matches before pagination.
 */
export async function listStoreProducts(
  req: StoreRequest,
  query: Query,
  { context, ids, page }: { context: PriceContext; ids?: string[]; page?: { limit: number; offset: number } }
) {
  const { data, metadata } = await query.graph(
    {
      entity: "product",
      fields: STORE_PRODUCT_FIELDS,
      filters: { ...visibleProductFilters(req), ...(ids ? { id: ids } : {}) },
      context,
      ...(page ? { pagination: { skip: page.offset, take: page.limit } } : {}),
    },
    { locale: req.locale }
  )
  const products = data as StoreListingProduct[]

  const variants = products.flatMap((product) => product.variants ?? [])
  const variantIds = variants.map((variant) => variant.id).filter((id): id is string => typeof id === "string")

  if (variantIds.length) {
    const salesChannelIds = req.publishable_key_context?.sales_channel_ids ?? []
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
export function inIdOrder<T extends { id: string }>(ids: string[], products: T[]) {
  const byId = new Map(products.map((product) => [product.id, product]))

  return ids.flatMap((id) => byId.get(id) ?? [])
}
