import { toUpstreamError } from "#server/utils/medusa-proxy"
import { fetchProductListing } from "#server/utils/product-listing"
import { parseProductSearchSort } from "#server/utils/product-search"
import { parseIds, parsePositiveInteger, parsePriceFilter } from "#server/utils/query"
import { getRequiredRegionId } from "#server/utils/region"

type SearchRequestBody = {
    q?: string
}

const DEFAULT_LIMIT = 24
const MAX_LIMIT = 48
const MAX_QUERY_LENGTH = 200

export default defineEventHandler(async (event) => {
    const body = await readBody<SearchRequestBody>(event)
    const query = getQuery(event)

    const q = typeof body?.q === "string" ? body.q.trim().slice(0, MAX_QUERY_LENGTH) : ""
    if (!q) {
        throw createError({ statusCode: 400, statusMessage: "Search query is required" })
    }

    const regionId = getRequiredRegionId(query.region_id)

    setHeader(event, "Cache-Control", "no-store")

    try {
        return await fetchProductListing(event, {
            q,
            regionId,
            countryCode: query.country_code ? String(query.country_code) : null,
            scopeCategoryId: null,
            sort: parseProductSearchSort(query.sort),
            offset: parsePositiveInteger(query.offset, 0),
            limit: Math.min(Math.max(parsePositiveInteger(query.limit, DEFAULT_LIMIT), 1), MAX_LIMIT),
            suggest: String(query.suggest ?? "false") === "true",
            categoryIds: parseIds(query.category_ids),
            collectionIds: parseIds(query.collection_ids),
            typeIds: parseIds(query.type_ids),
            tagIds: parseIds(query.tag_ids),
            inStockOnly: String(query.in_stock_only ?? "false") === "true",
            minPrice: parsePriceFilter(query.min_price),
            maxPrice: parsePriceFilter(query.max_price)
        })
    } catch (error: unknown) {
        throw toUpstreamError(error, "Failed to fetch search results")
    }
})
