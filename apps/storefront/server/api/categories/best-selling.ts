import type { H3Event } from "h3"

import { fetchMedusaJson, toUpstreamError } from "#server/utils/medusa-proxy"
import { VARIANT_AVAILABILITY_FIELDS } from "#server/utils/products"
import { definePublicCachedFunction } from "#server/utils/public-cache"
import { getRequiredRegionId } from "#server/utils/region"
import { LIMIT } from "@/utils/consts"

type BestSellingQuery = {
    regionId: string
    countryCode: string
    limit: string
    offset: string
    view: string
}

// Cached per language and query. Medusa prices a signed-in shopper's products for their customer group, so
// their requests skip the cache and go to Medusa with their session.
const fetchBestSelling = definePublicCachedFunction(
    "best-selling",
    async (event: H3Event, { regionId, countryCode, limit, offset, view }: BestSellingQuery) => {
        const searchParams = new URLSearchParams({
            region_id: regionId,
            limit,
            offset
        })

        if (view === "card") {
            searchParams.set(
                "fields",
                `id,title,handle,thumbnail,subtitle,description,*images,+metadata,*collection,*type,*categories,*variants.calculated_price,${VARIANT_AVAILABILITY_FIELDS}`
            )
        } else {
            searchParams.set("fields", VARIANT_AVAILABILITY_FIELDS)
        }

        if (countryCode) {
            searchParams.set("country_code", countryCode)
        }

        const signedIn = Boolean(getCookie(event, "connect.sid"))
        return fetchMedusaJson(event, `/store/products/bestselling?${searchParams.toString()}`, signedIn ? {} : { cookie: "" })
    },
    {
        keyOf: (_event, { regionId, countryCode, limit, offset, view }) => [regionId, countryCode, limit, offset, view],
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
            offset: query.offset != null ? String(query.offset) : "0",
            view: query.view === "card" ? "card" : "default"
        })
    } catch (error: unknown) {
        throw toUpstreamError(error, "Failed to fetch products")
    }
})
