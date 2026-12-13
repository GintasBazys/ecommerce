import { customerError } from "#server/utils/errors"
import { toUpstreamError } from "#server/utils/medusa-proxy"
import { fetchProductListing, parseListingParams } from "#server/utils/product-listing"
import { parseProductSearchSort } from "#server/utils/product-search"

type SearchRequestBody = {
    q?: string
}

const DEFAULT_LIMIT = 24
const MAX_QUERY_LENGTH = 200

export default defineEventHandler(async (event) => {
    const body = await readBody<SearchRequestBody>(event)
    const query = getQuery(event)

    const q = typeof body?.q === "string" ? body.q.trim().slice(0, MAX_QUERY_LENGTH) : ""
    if (!q) {
        throw customerError(400, "Enter a search term.")
    }

    const listingParams = parseListingParams(query, { categoryIdsParam: "category_ids", defaultLimit: DEFAULT_LIMIT })

    setHeader(event, "Cache-Control", "no-store")

    try {
        return await fetchProductListing(event, {
            ...listingParams,
            q,
            scopeCategoryId: null,
            sort: parseProductSearchSort(query.sort),
            suggest: String(query.suggest ?? "false") === "true"
        })
    } catch (error: unknown) {
        throw toUpstreamError(error, "Failed to fetch search results")
    }
})
