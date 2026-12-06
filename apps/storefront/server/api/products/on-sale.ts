
import { getRequestMedusaLocale } from "#server/utils/locale"
import { fetchMedusaJson, toUpstreamError } from "#server/utils/medusa-proxy"
import { parsePositiveInteger } from "#server/utils/query"
import { getRequiredRegionId } from "#server/utils/region"
import { type OnSaleProductsResponse, parseOnSaleSort } from "~~/shared/on-sale"

const DEFAULT_LIMIT = 20
const MAX_LIMIT = 48

// The backend returns full product cards (prices, images, availability), so no field list is sent.
export default defineEventHandler(async (event) => {
    const query = getQuery(event)

    const limit = Math.min(parsePositiveInteger(query.limit, DEFAULT_LIMIT), MAX_LIMIT)
    const offset = parsePositiveInteger(query.offset, 0)
    const regionId = getRequiredRegionId(query.region_id)
    // Two-letter ISO country code, the only shape Medusa accepts for tax pricing.
    const countryCode = typeof query.country_code === "string" && /^[a-z]{2}$/i.test(query.country_code) ? query.country_code.toLowerCase() : ""

    const searchParams = new URLSearchParams({
        region_id: regionId,
        locale: getRequestMedusaLocale(event, query.locale),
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
        return payload
    } catch (error: unknown) {
        setHeader(event, "Cache-Control", "no-store")
        throw toUpstreamError(error, "Failed to fetch on-sale products")
    }
})
