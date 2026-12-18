import { MedusaResponse } from "@medusajs/framework/http"
import { HttpTypes } from "@medusajs/framework/types"
import { createFindParams } from "@medusajs/medusa/api/utils/validators"
import { wrapProductsWithTaxPrices } from "@medusajs/medusa/api/store/products/helpers"
import { StoreRequestWithContext } from "@medusajs/medusa/api/store/types"
import { z } from "@medusajs/framework/zod"
import {
  ContainerRegistrationKeys,
  getTotalVariantAvailability,
  getVariantAvailability,
  QueryContext,
} from "@medusajs/framework/utils"

export const GetStoreBestsellingProductsSchema = createFindParams().merge(
  z.object({
    region_id: z.string().optional(),
    country_code: z.string().optional(),
    province: z.string().optional(),
  })
)

type GetStoreBestsellingProductsQuery = z.infer<
  typeof GetStoreBestsellingProductsSchema
>

type RankedProductRow = {
  product_id: string
  quantity_sold: string | number
  total_count: string | number
}

type ProductVariant = {
  id?: string
  manage_inventory?: boolean
  inventory_quantity?: number
}

type ProductWithVariants = {
  id: string
  variants?: ProductVariant[]
  [key: string]: unknown
}

export const GET = async (
  req: StoreRequestWithContext<unknown, GetStoreBestsellingProductsQuery>,
  res: MedusaResponse
) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const pgConnection = req.scope.resolve(
    ContainerRegistrationKeys.PG_CONNECTION
  )

  const requestQuery = (req.validatedQuery ?? req.query ?? {}) as Partial<
    GetStoreBestsellingProductsQuery
  >

  const parsedLimit = Number(requestQuery.limit ?? 20)
  const parsedOffset = Number(requestQuery.offset ?? 0)

  const limit = Number.isFinite(parsedLimit) ? Math.max(0, parsedLimit) : 20
  const offset = Number.isFinite(parsedOffset) ? Math.max(0, parsedOffset) : 0
  const region_id = requestQuery.region_id
  const country_code = requestQuery.country_code
  const province = requestQuery.province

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
    [limit, offset]
  )) as { rows?: RankedProductRow[] } | RankedProductRow[]

  const rows = Array.isArray(rankedProducts)
    ? rankedProducts
    : rankedProducts.rows ?? []

  if (!rows.length) {
    return res.json({
      products: [],
      count: 0,
      limit,
      offset,
    })
  }

  const productIds = rows.map((row) => row.product_id)

  let pricingContext:
    | {
        region_id: string
        currency_code: string
        country_code?: string
      }
    | undefined

  if (region_id) {
    const { data: regions } = await query.graph({
      entity: "region",
      fields: ["id", "currency_code", "automatic_taxes"],
      filters: { id: region_id },
    })

    const region = regions[0]
    const currencyCode = region?.currency_code

    if (!currencyCode) {
      return res.status(400).json({
        message: "Invalid region_id",
      })
    }

    pricingContext = {
      region_id: String(region_id),
      currency_code: currencyCode,
      ...(country_code ? { country_code: String(country_code) } : {}),
    }

    if (region?.automatic_taxes && country_code) {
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
  }

  const context = pricingContext
    ? { variants: { calculated_price: QueryContext(pricingContext) } }
    : undefined

  const productFields = ["*", "variants.*", "images.*"]

  if (pricingContext) {
    productFields.push("variants.calculated_price.*")
  }

  // In the request's language, as Medusa's own /store/products route does (titles, descriptions, options).
  const { data: rawProducts } = await query.graph({
    entity: "product",
    fields: productFields,
    filters: {
      id: productIds,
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

  const productsById = new Map(
    products.map((product) => [product.id, product])
  )

  const bestsellingProducts = rows
    .map((row) => {
      const product = productsById.get(row.product_id)

      if (!product) {
        return null
      }

      return {
        ...product,
        quantity_sold: Number(row.quantity_sold),
      }
    })
    .filter((product): product is NonNullable<typeof product> => Boolean(product))

  return res.json({
    products: bestsellingProducts,
    count: Number(rows[0]?.total_count ?? 0),
    limit,
    offset,
  })
}
