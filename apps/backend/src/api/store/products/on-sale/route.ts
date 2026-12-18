import { MedusaResponse } from "@medusajs/framework/http"
import { HttpTypes, RemoteQueryFunction } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  getTotalVariantAvailability,
  PriceListStatus,
  PriceListType,
  getVariantAvailability,
  QueryContext,
} from "@medusajs/framework/utils"
import { wrapProductsWithTaxPrices } from "@medusajs/medusa/api/store/products/helpers"
import { StoreRequestWithContext } from "@medusajs/medusa/api/store/types"

import { getSaleSummary, normalizeOnSaleSort, SaleSummary, sortSaleProducts } from "../../../../lib/on-sale"

type OnSaleProductsQuery = {
  region_id?: string
  country_code?: string
  province?: string
  limit?: string | number
  offset?: string | number
  sort?: string
}

type ProductVariant = {
  id?: string
  manage_inventory?: boolean
  inventory_quantity?: number
  calculated_price?: {
    calculated_amount?: number | string | null
    original_amount?: number | string | null
  } | null
}

type ProductWithVariants = {
  id: string
  created_at?: string | Date
  variants?: ProductVariant[]
}

const MAX_LIMIT = 48

function parsePositiveInteger(value: string | number | undefined, fallback: number) {
  const parsed = Number(value ?? fallback)

  if (!Number.isFinite(parsed) || parsed < 0) {
    return fallback
  }

  return Math.floor(parsed)
}

// Products that could be on sale: those with a variant priced in an active sale price list. Only these are
// priced for the listing, instead of the whole catalogue; the calculated price still decides which really are
// (regional prices, date window, customer group rules).
async function findSaleCandidateProductIds(query: Omit<RemoteQueryFunction, symbol>): Promise<string[]> {
  const { data: priceLists } = await query.graph({
    entity: "price_list",
    fields: ["prices.price_set_id"],
    filters: { type: PriceListType.SALE, status: PriceListStatus.ACTIVE },
  })
  const priceSetIds = [
    ...new Set(
      (priceLists as { prices?: { price_set_id?: string | null }[] }[]).flatMap((priceList) =>
        (priceList.prices ?? []).map((price) => price.price_set_id).filter((id): id is string => Boolean(id))
      )
    ),
  ]

  if (!priceSetIds.length) {
    return []
  }

  const { data: variants } = await query.graph({
    entity: "product_variant",
    fields: ["product_id"],
    filters: { price_set: { id: priceSetIds } },
  })

  return [...new Set((variants as { product_id?: string | null }[]).map((variant) => variant.product_id).filter((id): id is string => Boolean(id)))]
}

export const GET = async (
  req: StoreRequestWithContext<unknown, OnSaleProductsQuery>,
  res: MedusaResponse
) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const requestQuery = (req.validatedQuery ?? req.query ?? {}) as OnSaleProductsQuery

  const regionId = requestQuery.region_id
  const countryCode = requestQuery.country_code
  const province = requestQuery.province
  const limit = Math.min(parsePositiveInteger(requestQuery.limit, 20), MAX_LIMIT)
  const offset = parsePositiveInteger(requestQuery.offset, 0)
  const sort = normalizeOnSaleSort(requestQuery.sort)

  if (!regionId) {
    return res.status(400).json({ message: "region_id is required" })
  }

  const { data: regions } = await query.graph({
    entity: "region",
    fields: ["id", "currency_code", "automatic_taxes"],
    filters: { id: regionId },
  })

  const region = regions[0]
  const currencyCode = region?.currency_code

  if (!currencyCode) {
    return res.status(400).json({ message: "Invalid region_id" })
  }

  const pricingContext = {
    region_id: String(regionId),
    currency_code: currencyCode,
    ...(countryCode ? { country_code: String(countryCode) } : {}),
  }

  if (region?.automatic_taxes && countryCode) {
    req.taxContext = {
      taxLineContext: {
        address: {
          country_code: String(countryCode),
          ...(province ? { province_code: String(province) } : {}),
        },
        locale: req.locale,
      },
      taxInclusivityContext: {
        automaticTaxes: true,
      },
    }
  }

  const context = {
    variants: { calculated_price: QueryContext(pricingContext) },
  }
  // Only products sold through the publishable key's sales channels, as on every other store listing.
  const salesChannelIds = req.publishable_key_context?.sales_channel_ids ?? []
  const candidateProductIds = await findSaleCandidateProductIds(query)
  const saleProducts: (SaleSummary & { id: string; created_at: number })[] = []
  const batchSize = 200
  let currentOffset = 0

  while (currentOffset < candidateProductIds.length) {
    const { data: rawProducts } = await query.graph({
      entity: "product",
      fields: [
        "id",
        "created_at",
        "variants.id",
        "variants.calculated_price.calculated_amount",
        "variants.calculated_price.original_amount",
        "variants.calculated_price.calculated_price.price_list_type",
      ],
      filters: {
        id: candidateProductIds.slice(currentOffset, currentOffset + batchSize),
        status: "published",
        ...(salesChannelIds.length ? { sales_channels: { id: salesChannelIds } } : {}),
      },
      context,
    })
    const products = rawProducts as ProductWithVariants[]

    for (const product of products) {
      const summary = getSaleSummary(product.variants)

      if (summary) {
        saleProducts.push({ id: product.id, created_at: new Date(product.created_at ?? 0).getTime(), ...summary })
      }
    }

    currentOffset += batchSize
  }

  // Newest first, which every sort keeps as its tie-breaker.
  saleProducts.sort((a, b) => b.created_at - a.created_at || a.id.localeCompare(b.id))
  const sortedSaleProducts = sortSaleProducts(saleProducts, sort)
  const paginatedProductIds = sortedSaleProducts.slice(offset, offset + limit).map((product) => product.id)
  // Largest saving across every sale product, for "Up to X% off" headings.
  const maxDiscountPercent = saleProducts.reduce((max, product) => Math.max(max, product.discount_percent), 0)

  if (!paginatedProductIds.length) {
    return res.json({ products: [], count: saleProducts.length, max_discount_percent: maxDiscountPercent, limit, offset })
  }

  // In the request's language, as Medusa's own /store/products route does (titles, descriptions, options).
  const { data: rawProducts } = await query.graph({
    entity: "product",
    fields: [
      "*",
      "collection.*",
      "type.*",
      "tags.*",
      "categories.*",
      "images.*",
      "variants.*",
      "variants.calculated_price.*",
    ],
    filters: {
      id: paginatedProductIds,
    },
    context,
  }, { locale: req.locale })
  const products = rawProducts as ProductWithVariants[]

  const variants = products.flatMap((product) => product.variants ?? [])
  const variantIds = variants
    .map((variant) => variant.id)
    .filter((id): id is string => typeof id === "string")

  if (variantIds.length) {
    const publishableKeySalesChannelIds =
      req.publishable_key_context?.sales_channel_ids ?? []

    const salesChannelId =
      publishableKeySalesChannelIds.length === 1
        ? publishableKeySalesChannelIds[0]
        : undefined

    const availability = salesChannelId
      ? await getVariantAvailability(query, {
          variant_ids: variantIds,
          sales_channel_id: salesChannelId,
        })
      : await getTotalVariantAvailability(query, {
          variant_ids: variantIds,
        })

    for (const variant of variants) {
      if (!variant.id || !variant.manage_inventory) {
        continue
      }

      variant.inventory_quantity = availability[variant.id]?.availability ?? 0
    }
  }

  await wrapProductsWithTaxPrices(req, products as unknown as HttpTypes.StoreProduct[])

  const productsById = new Map(products.map((product) => [product.id, product]))
  const onSaleProducts = paginatedProductIds
    .map((productId) => productsById.get(productId))
    .filter((product): product is NonNullable<typeof product> => Boolean(product))

  return res.json({
    products: onSaleProducts,
    count: saleProducts.length,
    max_discount_percent: maxDiscountPercent,
    limit,
    offset,
  })
}
