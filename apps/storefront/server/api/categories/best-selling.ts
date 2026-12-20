import type { H3Event } from "h3"

import { fetchMedusaJson, toUpstreamError } from "#server/utils/medusa-proxy"
import { definePublicCachedFunction } from "#server/utils/public-cache"
import { getRequiredRegionId } from "#server/utils/region"
import { LIMIT } from "@/utils/consts"
import { type ProductCardProduct, toProductCard } from "~~/shared/product-card"

type BestSellingQuery = {
    regionId: string
    countryCode: string
    limit: string
    offset: string
}

// Best-selling products as product cards, cached per language and query. The backend route sends whole products
// whatever `fields` asks for, so they are cut down here. Medusa prices a signed-in shopper's
// products for their customer group, so their requests skip the cache and go to Medusa with their session.
const fetchBestSelling = definePublicCachedFunction(
    "best-selling",
    async (event: H3Event, { regionId, countryCode, limit, offset }: BestSellingQuery) => {
        const searchParams = new URLSearchParams({ region_id: regionId, limit, offset })

        if (countryCode) {
            searchParams.set("country_code", countryCode)
        }

        const signedIn = Boolean(getCookie(event, "connect.sid"))
        const { products } = await fetchMedusaJson<{ products?: ProductCardProduct[] }>(
            event,
            `/store/products/bestselling?${searchParams.toString()}`,
            signedIn ? {} : { cookie: "" }
        )

        return { products: (products ?? []).map(toProductCard) }
    },
    {
        keyOf: (_event, { regionId, countryCode, limit, offset }) => [regionId, countryCode, limit, offset],
        shouldBypassCache: (event) => Boolean(getCookie(event, "connect.sid"))
    }
)

export default defineEventHandler(async (event) => {
    const query = getQuery(event)
    setHeader(event, "Cache-Control", "no-store")

    // Validated before the try, so a bad region is a 400 rather than an upstream failure.
    const regionId = getRequiredRegionId(query.region_id)

    try {
        return await fetchBestSelling(event, {
            regionId,
            countryCode: query.country_code ? String(query.country_code) : "",
            limit: query.limit != null ? String(query.limit) : String(LIMIT),
            offset: query.offset != null ? String(query.offset) : "0"
        })
    } catch (error: unknown) {
        throw toUpstreamError(error, "Failed to fetch products")
    }
})
