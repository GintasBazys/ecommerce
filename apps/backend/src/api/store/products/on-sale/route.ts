import { MedusaResponse } from "@medusajs/framework/http"
import { HttpTypes } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  getTotalVariantAvailability,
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
  variants?: ProductVariant[]
}

function parsePositiveInteger(value: string | number | undefined, fallback: number) {
  const parsed = Number(value ?? fallback)

  if (!Number.isFinite(parsed) || parsed < 0) {
    return fallback
  }

  return Math.floor(parsed)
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
  const limit = parsePositiveInteger(requestQuery.limit, 20)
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
  const saleProducts: (SaleSummary & { id: string })[] = []
  const batchSize = 200
  let currentOffset = 0
  let totalProducts = 0

  do {
    const { data: rawProducts, metadata } = await query.graph({
      entity: "product",
      fields: [
        "id",
        "created_at",
        "variants.id",
        "variants.calculated_price.calculated_amount",
        "variants.calculated_price.original_amount",
      ],
      filters: {
        status: "published",
      },
      context,
      pagination: {
        skip: currentOffset,
        take: batchSize,
        order: {
          created_at: "DESC",
          id: "ASC",
        },
      },
    })
    const products = rawProducts as ProductWithVariants[]

    totalProducts = metadata?.count ?? products.length

    for (const product of products) {
      const summary = getSaleSummary(product.variants)

      if (summary) {
        saleProducts.push({ id: product.id, ...summary })
      }
    }

    currentOffset += batchSize
  } while (currentOffset < totalProducts)

  const sortedSaleProducts = sortSaleProducts(saleProducts, sort)
  const paginatedProductIds = sortedSaleProducts.slice(offset, offset + limit).map((product) => product.id)
  // Largest saving across every sale product, for "Up to X% off" headings.
  const maxDiscountPercent = saleProducts.reduce((max, product) => Math.max(max, product.discount_percent), 0)

  if (!paginatedProductIds.length) {
    return res.json({ products: [], count: saleProducts.length, max_discount_percent: maxDiscountPercent, limit, offset })
  }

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
  })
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
