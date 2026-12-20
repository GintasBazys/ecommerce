
import { fetchMedusaJson, toUpstreamError } from "#server/utils/medusa-proxy"
import { parsePositiveInteger } from "#server/utils/query"
import { getRequiredRegionId } from "#server/utils/region"
import { type OnSaleProductsResponse, parseOnSaleSort } from "~~/shared/on-sale"
import { toProductCard } from "~~/shared/product-card"

const DEFAULT_LIMIT = 20
const MAX_LIMIT = 48

// Offers as product cards. The backend sends whole products (it ignores a field list), so they are cut down here.
export default defineEventHandler(async (event) => {
    const query = getQuery(event)

    const limit = Math.min(parsePositiveInteger(query.limit, DEFAULT_LIMIT), MAX_LIMIT)
    const offset = parsePositiveInteger(query.offset, 0)
    const regionId = getRequiredRegionId(query.region_id)
    // Two-letter ISO country code, the only shape Medusa accepts for tax pricing.
    const countryCode = typeof query.country_code === "string" && /^[a-z]{2}$/i.test(query.country_code) ? query.country_code.toLowerCase() : ""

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
        const payload = await fetchMedusaJson<OnSaleProductsResponse>(event, `/store/products/on-sale?${searchParams.toString()}`)
        setHeader(event, "Cache-Control", "no-store")
        return { ...payload, products: payload.products.map(toProductCard) }
    } catch (error: unknown) {
        setHeader(event, "Cache-Control", "no-store")
        throw toUpstreamError(error, "Failed to fetch on-sale products")
    }
})
