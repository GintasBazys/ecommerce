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

type CategoryProductsQuery = {
  region_id?: string
  category_id?: string
  country_code?: string
  province?: string
  limit?: string | number
  offset?: string | number
}

type CategoryProductReference = {
  id?: unknown
}

type ProductVariant = {
  id?: string
  manage_inventory?: boolean
  inventory_quantity?: number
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
  req: StoreRequestWithContext<unknown, CategoryProductsQuery>,
  res: MedusaResponse
) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const requestQuery = (req.validatedQuery ?? req.query ?? {}) as CategoryProductsQuery

  const regionId = requestQuery.region_id
  const categoryId = requestQuery.category_id
  const countryCode = requestQuery.country_code
  const province = requestQuery.province
  const limit = parsePositiveInteger(requestQuery.limit, 200)
  const offset = parsePositiveInteger(requestQuery.offset, 0)

  if (!regionId) {
    return res.status(400).json({ message: "region_id is required" })
  }

  let productIds: string[] | undefined

  if (categoryId) {
    const { data: categories } = await query.graph({
      entity: "product_category",
      fields: ["products.id"],
      filters: { id: categoryId },
    })

    productIds = Array.from(
      new Set(
        (categories[0]?.products ?? [])
          .map((product: CategoryProductReference) => product.id)
          .filter((id: unknown): id is string => typeof id === "string")
      )
    )

    if (!productIds.length) {
      return res.json({ products: [], count: 0, limit, offset })
    }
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

  // In the request's language, as Medusa's own /store/products route does (titles, descriptions, options).
  const { data: rawProducts, metadata } = await query.graph({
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
      ...(productIds ? { id: productIds } : {}),
    },
    context: {
      variants: { calculated_price: QueryContext(pricingContext) },
    },
    pagination: { skip: offset, take: limit },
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

  return res.json({
    products,
    count: productIds?.length ?? metadata?.count ?? products.length,
    limit,
    offset,
  })
}
