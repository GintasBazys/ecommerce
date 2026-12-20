
import { fetchMedusaJson, toUpstreamError } from "#server/utils/medusa-proxy"
import { parseCountryCode, parseListingPage } from "#server/utils/query"
import { getRequiredRegionId } from "#server/utils/region"
import { type OnSaleProductsResponse, parseOnSaleSort } from "~~/shared/on-sale"
import { type ProductCardSource, toProductCard } from "~~/shared/product-card"

// Offers as product cards (toProductCard leaves out the price details the card does not read).
export default defineEventHandler(async (event) => {
    const query = getQuery(event)

    const { limit, offset } = parseListingPage(query, { defaultLimit: 20, maxLimit: 48 })
    const regionId = getRequiredRegionId(query.region_id)
    const countryCode = parseCountryCode(query.country_code)

    const searchParams = new URLSearchParams({
        region_id: regionId,
        limit: String(limit),
        offset: String(offset),
        sort: parseOnSaleSort(query.sort)
    })

    if (countryCode) {
        searchParams.set("country_code", countryCode)
    }

    try {
        const payload = await fetchMedusaJson<Omit<OnSaleProductsResponse, "products"> & { products: ProductCardSource[] }>(
            event,
            `/store/products/on-sale?${searchParams.toString()}`
        )
        setHeader(event, "Cache-Control", "no-store")
        return { ...payload, products: payload.products.map(toProductCard) } satisfies OnSaleProductsResponse
    } catch (error: unknown) {
        setHeader(event, "Cache-Control", "no-store")
        throw toUpstreamError(error, "Failed to fetch on-sale products")
    }
})
