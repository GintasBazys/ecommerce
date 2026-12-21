import { genericError, serverFailure } from "#server/utils/errors"
import { resolveLocalizedHandle } from "#server/utils/localized-handles"
import { assertMedusaResponse, fetchMedusaResponse, safeJson, toUpstreamError } from "#server/utils/medusa-proxy"
import { parseCountryCode, parseListingPage } from "#server/utils/query"
import { getRequiredRegionId } from "#server/utils/region"
import { LIMIT } from "@/utils/consts"
import { PRODUCT_CARD_FIELDS, type ProductCardSource, toProductCard } from "~~/shared/product-card"

type ProductsResponse = {
    products?: ProductCardSource[]
    count?: number
}

const MAX_HANDLE_LOOKUP = 8

function parseHandles(value: unknown): string[] {
    const values = Array.isArray(value) ? value : [value]

    return values
        .flatMap((item) => String(item ?? "").split(","))
        .map((item) => item.trim())
        .filter(Boolean)
        .filter((item, index, items) => items.indexOf(item) === index)
        .slice(0, MAX_HANDLE_LOOKUP)
}

// Product cards (shared/product-card.ts): the newest products, a category's (related products, through the
// backend's /store/category-products) or those with the given `handles` (recently viewed). The product page's
// own product comes from /api/products/product.
export default defineEventHandler(async (event) => {
    const query = getQuery(event)

    const { limit, offset } = parseListingPage(query, { defaultLimit: LIMIT, maxLimit: 48 })
    const categoryId = query.category_id != null ? String(query.category_id) : null
    const requestedHandles = parseHandles(query.handles)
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

    // Handles may be in any language (a recently viewed product saved from a Lithuanian page); Medusa finds
    // products by their own handle only.
    let handles: string[] = []

    try {
        if (requestedHandles.length) {
            const resolved = await Promise.all(requestedHandles.map((item) => resolveLocalizedHandle(event, "product", item)))
            handles = resolved.flatMap((item) => (item ? [item.ownHandle] : []))

            if (!handles.length) {
                setHeader(event, "Cache-Control", "no-store")
                return { products: [], count: 0 }
            }
        }
    } catch (error: unknown) {
        setHeader(event, "Cache-Control", "no-store")
        throw toUpstreamError(error, "Failed to resolve product handles")
    }

    if (handles.length) {
        try {
            const responses = await Promise.all(
                handles.map(async (productHandle) => {
                    const handleParams = new URLSearchParams(queryParams)
                    handleParams.set("handle", productHandle)
                    handleParams.set("limit", "1")
                    handleParams.set("offset", "0")

                    const response = await fetchMedusaResponse(event, `/store/products?${handleParams.toString()}`, {
                        method: "GET"
                    })

                    await assertMedusaResponse(response)

                    return safeJson<ProductsResponse>(response)
                })
            )

            setHeader(event, "Cache-Control", "no-store")

            return {
                products: responses.flatMap((response) => response?.products?.[0] ?? []).map(toProductCard),
                count: responses.length
            }
        } catch (error: unknown) {
            setHeader(event, "Cache-Control", "no-store")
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
