import { MedusaResponse } from "@medusajs/framework/http"
import { RemoteQueryFunction } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, PriceListStatus, PriceListType } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { StoreRequestWithContext } from "@medusajs/medusa/api/store/types"

import { getSaleSummary, normalizeOnSaleSort, SaleSummary, sortSaleProducts } from "../../../../lib/on-sale"
import { listingPriceContext, listRankedProducts, StoreListingSchema, visibleProductFilters } from "../../../../lib/store-product-listing"

export const GetStoreOnSaleProductsSchema = StoreListingSchema.extend({ sort: z.string().optional() })

// A sale candidate's prices, enough to tell whether it is on sale and by how much.
type PricedProduct = {
  id: string
  created_at?: string | Date
  variants?: {
    calculated_price?: {
      calculated_amount?: number | string | null
      original_amount?: number | string | null
    } | null
  }[]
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
  req: StoreRequestWithContext<unknown, z.infer<typeof GetStoreOnSaleProductsSchema>>,
  res: MedusaResponse
) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { limit, offset, sort } = req.validatedQuery
  const page = { limit, offset }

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
        ...visibleProductFilters(req),
      },
      context: listingPriceContext(req),
    })
    const products = rawProducts as PricedProduct[]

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
  const rankedIds = sortSaleProducts(saleProducts, normalizeOnSaleSort(sort)).map((product) => product.id)
  // Largest saving across every sale product, for "Up to X% off" headings.
  const maxDiscountPercent = saleProducts.reduce((max, product) => Math.max(max, product.discount_percent), 0)
  const { products, count } = await listRankedProducts(req, query, { rankedIds, page })

  return res.json({ products, count, max_discount_percent: maxDiscountPercent, ...page })
}
