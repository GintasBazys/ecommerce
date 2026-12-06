
import { fetchMedusaJson, toUpstreamError } from "#server/utils/medusa-proxy"
import { VARIANT_AVAILABILITY_FIELDS } from "#server/utils/products"
import { getRequiredRegionId } from "#server/utils/region"
import { LIMIT } from "@/utils/consts"
import { ON_SALE_SORTS, type OnSaleSort } from "~~/shared/on-sale"

export default defineEventHandler(async (event) => {
    const query = getQuery(event)

    const limit = query.limit != null ? String(query.limit) : String(LIMIT)
    const offset = query.offset != null ? String(query.offset) : "0"
    const regionId = getRequiredRegionId(query.region_id)
    const countryCode = query.country_code ? String(query.country_code) : ""
    const view = query.view ? String(query.view) : "default"
    const sort = typeof query.sort === "string" && ON_SALE_SORTS.includes(query.sort as OnSaleSort) ? query.sort : ""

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

    if (sort) {
        searchParams.set("sort", sort)
    }

    try {
        const payload = await fetchMedusaJson(event, `/store/products/on-sale?${searchParams.toString()}`)
        setHeader(event, "Cache-Control", "no-store")
        return payload
    } catch (error: unknown) {
        setHeader(event, "Cache-Control", "no-store")
        throw toUpstreamError(error, "Failed to fetch on-sale products")
    }
})
