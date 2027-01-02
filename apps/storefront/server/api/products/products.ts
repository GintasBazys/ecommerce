import { genericError } from "#server/utils/errors"
import { toUpstreamError } from "#server/utils/medusa-proxy"
import { fetchStoreProducts, fetchStoreProductsByIds } from "#server/utils/products"
import { parseCountryCode, parseIds, parseListingPage } from "#server/utils/query"
import { getRequiredRegionId } from "#server/utils/region"
import { isMedusaId } from "#server/utils/request"
import { LIMIT } from "@/utils/consts"
import { PRODUCT_CARD_FIELDS, type ProductCardSource, toProductCard } from "~~/shared/product-card"

const MAX_PRODUCTS = 48

// Product cards (shared/product-card.ts): the newest products, a category's (related products, through the
// backend's /store/category-products) or those with the given `ids`, in that order (recently viewed, the wishlist).
// The product page's own product comes from /api/products/product.
export default defineEventHandler(async (event) => {
    const query = getQuery(event)
    setHeader(event, "Cache-Control", "no-store")

    const regionId = getRequiredRegionId(query.region_id)
    const countryCode = parseCountryCode(query.country_code)

    if (!countryCode) {
        throw genericError(400)
    }

    try {
        if (query.ids !== undefined) {
            const ids = [...new Set(parseIds(query.ids))].filter((id) => isMedusaId(id, "prod")).slice(0, MAX_PRODUCTS)
            const products = await fetchStoreProductsByIds<ProductCardSource>(event, ids, { regionId, countryCode, fields: PRODUCT_CARD_FIELDS })

            return { products: products.map(toProductCard), count: products.length }
        }

        const { limit, offset } = parseListingPage(query, { defaultLimit: LIMIT, maxLimit: MAX_PRODUCTS })
        const searchParams = new URLSearchParams({
            region_id: regionId,
            country_code: countryCode,
            limit: String(limit),
            offset: String(offset)
        })

        // The category listing always returns card fields, newest first, and accepts neither parameter.
        if (query.category_id) {
            searchParams.set("category_id", String(query.category_id))
        } else {
            searchParams.set("fields", PRODUCT_CARD_FIELDS)
            searchParams.set("order", "-created_at")
        }

        const { products, count } = await fetchStoreProducts<ProductCardSource>(
            event,
            searchParams,
            query.category_id ? "/store/category-products" : "/store/products"
        )

        return { products: (products ?? []).map(toProductCard), count }
    } catch (error: unknown) {
        throw toUpstreamError(error, "Failed to fetch products")
    }
})
