import { customerError } from "#server/utils/errors"
import { toUpstreamError } from "#server/utils/medusa-proxy"
import { fetchProductListing, parseListingParams } from "#server/utils/product-listing"
import { parseProductSearchSort } from "#server/utils/product-search"
import { PRODUCT_CARD_FIELDS, toProductCard } from "~~/shared/product-card"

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
        throw customerError(400, "api.search.empty")
    }

    const listingParams = parseListingParams(query, { categoryIdsParam: "category_ids", defaultLimit: DEFAULT_LIMIT })

    setHeader(event, "Cache-Control", "no-store")

    const suggest = String(query.suggest ?? "false") === "true"

    try {
        // Suggestions show a product's collection or type; the results page shows product cards.
        const page = await fetchProductListing(event, {
            ...listingParams,
            q,
            scopeCategoryId: null,
            sort: parseProductSearchSort(query.sort),
            suggest,
            fields: suggest ? undefined : PRODUCT_CARD_FIELDS
        })

        return suggest ? page : { ...page, products: page.products.map(toProductCard) }
    } catch (error: unknown) {
        throw toUpstreamError(error, "Failed to fetch search results")
    }
})
