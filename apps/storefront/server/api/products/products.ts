import type { ProductDTO } from "@medusajs/types"

import { genericError, serverFailure } from "#server/utils/errors"
import { resolveLocalizedHandle } from "#server/utils/localized-handles"
import { assertMedusaResponse, fetchMedusaResponse, safeJson, toUpstreamError } from "#server/utils/medusa-proxy"
import { getRequiredRegionId } from "#server/utils/region"
import { LIMIT } from "@/utils/consts"
import { PRODUCT_CARD_FIELDS, type ProductCardProduct, toProductCard } from "~~/shared/product-card"
import { VARIANT_AVAILABILITY_FIELDS } from "~~/shared/variant-availability"

type ProductsResponse = {
    products?: ProductDTO[]
    count?: number
    // With `handle`: the product's handle in every language (useLocalizedRouteSlug).
    handles?: Record<string, string>
}

const DEFAULT_LIMIT = Number(LIMIT) || 12
const MAX_LIMIT = 48
const MAX_HANDLE_LOOKUP = 8

function parseBoundedInteger(value: unknown, fallbackValue: number, maximumValue: number): number {
    const source = Array.isArray(value) ? value[0] : value
    const parsedValue = Number.parseInt(String(source ?? ""), 10)

    if (!Number.isFinite(parsedValue) || parsedValue < 0) {
        return fallbackValue
    }

    return Math.min(parsedValue, maximumValue)
}

function parseHandles(value: unknown): string[] {
    const values = Array.isArray(value) ? value : [value]

    return values
        .flatMap((item) => String(item ?? "").split(","))
        .map((item) => item.trim())
        .filter(Boolean)
        .filter((item, index, items) => items.indexOf(item) === index)
        .slice(0, MAX_HANDLE_LOOKUP)
}

export default defineEventHandler(async (event) => {
    const query = getQuery(event)

    const limit = parseBoundedInteger(query.limit, DEFAULT_LIMIT, MAX_LIMIT)
    const offset = parseBoundedInteger(query.offset, 0, Number.MAX_SAFE_INTEGER)
    const categoryId = query.category_id != null ? String(query.category_id) : null
    const requestedHandle = query.handle ? String(query.handle) : null
    const requestedHandles = parseHandles(query.handles)
    const order = query.order ? String(query.order) : "-created_at"
    // `card` returns only what a product card shows (shared/product-card.ts).
    const isCardView = query.view === "card"

    const regionId = getRequiredRegionId(query.region_id)
    const countryCode = query.country_code ? String(query.country_code) : ""
    const fields = isCardView ? PRODUCT_CARD_FIELDS : `*variants.calculated_price,${VARIANT_AVAILABILITY_FIELDS},*categories,+metadata`
    const shapeProducts = (products: ProductDTO[]): ProductCardProduct[] | ProductDTO[] => (isCardView ? products.map(toProductCard) : products)

    const queryParams = new URLSearchParams({
        fields,
        region_id: regionId,
        country_code: countryCode,
        order
    })

    if (categoryId) {queryParams.set("category_id", categoryId)}
    if (countryCode) {queryParams.set("country_code", countryCode)}

    if (!countryCode) {
        throw genericError(400)
    }

    // Handles may be in any language (a Lithuanian page's URL, a recently viewed product saved from one);
    // Medusa finds products by their own handle only.
    let localizedHandles: Record<string, string> | undefined
    let handles: string[] = []

    try {
        if (requestedHandle) {
            const resolved = await resolveLocalizedHandle(event, "product", requestedHandle)

            if (!resolved) {
                setHeader(event, "Cache-Control", "no-store")
                return { products: [], count: 0 }
            }

            queryParams.set("handle", resolved.ownHandle)
            localizedHandles = resolved.handles
        }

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
                products: shapeProducts(responses.flatMap((response) => response?.products?.[0] ?? [])),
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

        const shaped = { ...payload, products: shapeProducts(payload.products ?? []) }
        return localizedHandles ? { ...shaped, handles: localizedHandles } : shaped
    } catch (error: unknown) {
        setHeader(event, "Cache-Control", "no-store")
        throw toUpstreamError(error, "Failed to fetch products")
    }
})
