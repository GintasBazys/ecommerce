import type { H3Event } from "h3"

import { hasSessionCookie } from "#server/utils/auth-token"
import { fetchMedusaJson, toUpstreamError } from "#server/utils/medusa-proxy"
import { definePublicCachedFunction } from "#server/utils/public-cache"
import { parseCountryCode, parseListingPage } from "#server/utils/query"
import { getRequiredRegionId } from "#server/utils/region"
import { LIMIT } from "@/utils/consts"
import { type ProductCardSource, toProductCard } from "~~/shared/product-card"

type BestSellingQuery = {
    regionId: string
    countryCode: string
    limit: number
    offset: number
}

// Best-selling products as product cards. `cookie` is the session to price them for; "" prices them for nobody.
async function loadBestSelling(event: H3Event, { regionId, countryCode, limit, offset }: BestSellingQuery, cookie?: string) {
    const searchParams = new URLSearchParams({ region_id: regionId, limit: String(limit), offset: String(offset) })

    if (countryCode) {
        searchParams.set("country_code", countryCode)
    }

    const { products } = await fetchMedusaJson<{ products?: ProductCardSource[] }>(event, `/store/products/bestselling?${searchParams.toString()}`, {
        cookie
    })

    return { products: (products ?? []).map(toProductCard) }
}

const cachedBestSelling = definePublicCachedFunction("best-selling", (event: H3Event, query: BestSellingQuery) => loadBestSelling(event, query, ""), {
    keyOf: (_event, { regionId, countryCode, limit, offset }) => [regionId, countryCode, limit, offset]
})

export default defineEventHandler(async (event) => {
    const query = getQuery(event)
    setHeader(event, "Cache-Control", "no-store")

    // Validated before the try, so a bad region is a 400 rather than an upstream failure.
    const bestSellingQuery: BestSellingQuery = {
        regionId: getRequiredRegionId(query.region_id),
        countryCode: parseCountryCode(query.country_code),
        ...parseListingPage(query, { defaultLimit: LIMIT, maxLimit: 48 })
    }

    try {
        // Medusa prices a signed-in shopper's products for their customer group, so those go to Medusa uncached.
        return await (hasSessionCookie(event) ? loadBestSelling(event, bestSellingQuery) : cachedBestSelling(event, bestSellingQuery))
    } catch (error: unknown) {
        throw toUpstreamError(error, "Failed to fetch products")
    }
})
