import { genericError, serverFailure } from "#server/utils/errors"
import { assertMedusaResponse, fetchMedusaResponse, safeJson, toUpstreamError } from "#server/utils/medusa-proxy"
import { fetchStoreProductsByIds } from "#server/utils/products"
import { parseCountryCode, parseIds, parseListingPage } from "#server/utils/query"
import { getRequiredRegionId } from "#server/utils/region"
import { isMedusaId } from "#server/utils/request"
import { LIMIT } from "@/utils/consts"
import { PRODUCT_CARD_FIELDS, type ProductCardSource, toProductCard } from "~~/shared/product-card"

type ProductsResponse = {
    products?: ProductCardSource[]
    count?: number
}

const MAX_PRODUCTS = 48

// Product cards (shared/product-card.ts): the newest products, a category's (related products, through the
// backend's /store/category-products) or those with the given `ids`, in that order (recently viewed, the wishlist).
// The product page's own product comes from /api/products/product.
export default defineEventHandler(async (event) => {
    const query = getQuery(event)

    const { limit, offset } = parseListingPage(query, { defaultLimit: LIMIT, maxLimit: MAX_PRODUCTS })
    const categoryId = query.category_id != null ? String(query.category_id) : null
    const order = query.order ? String(query.order) : "-created_at"

    const regionId = getRequiredRegionId(query.region_id)
    const countryCode = parseCountryCode(query.country_code)
    const queryParams = new URLSearchParams({
        fields: PRODUCT_CARD_FIELDS,
        region_id: regionId,
        country_code: countryCode,
        order
    })

    if (categoryId) {queryParams.set("category_id", categoryId)}
    if (countryCode) {queryParams.set("country_code", countryCode)}

    if (!countryCode) {
        throw genericError(400)
    }

    if (query.ids !== undefined) {
        setHeader(event, "Cache-Control", "no-store")
        const ids = [...new Set(parseIds(query.ids))].filter((id) => isMedusaId(id, "prod")).slice(0, MAX_PRODUCTS)

        try {
            const products = await fetchStoreProductsByIds<ProductCardSource>(event, ids, { regionId, countryCode, fields: PRODUCT_CARD_FIELDS })

            return { products: products.map(toProductCard), count: products.length }
        } catch (error: unknown) {
            throw toUpstreamError(error, "Failed to fetch products")
        }
    }

    queryParams.set("limit", String(limit))
    queryParams.set("offset", String(offset))

    const endpoint = categoryId ? "/store/category-products" : "/store/products"
    const path = `${endpoint}?${queryParams.toString()}`

    try {
        const response = await fetchMedusaResponse(event, path, {
            method: "GET"
        })

        await assertMedusaResponse(response)

        setHeader(event, "Cache-Control", "no-store")
        const payload = await safeJson<ProductsResponse>(response)

        if (payload === null) {
            throw serverFailure(502, "Medusa returned an unreadable products response")
        }

        return { ...payload, products: (payload.products ?? []).map(toProductCard) }
    } catch (error: unknown) {
        setHeader(event, "Cache-Control", "no-store")
        throw toUpstreamError(error, "Failed to fetch products")
    }
})
