import type { ProductSearchSort } from "#server/utils/product-search"

import { toUpstreamError } from "#server/utils/medusa-proxy"
import { fetchProductListing, parseListingParams } from "#server/utils/product-listing"
import { PRODUCT_CARD_FIELDS, toProductCard } from "~~/shared/product-card"

// A category page's product listing (or the all-products page's, without a category_id), served from
// the product search index: filters, facet counts, price range, sort and paging come from the index,
// and only the requested page of products is loaded.

const DEFAULT_ORDER = "-created_at"
const DEFAULT_LIMIT = 9

// The listing's sort values (see categorySortOptions in app/utils/categoryListing.ts) as index sorts.
const ORDER_TO_SORT: Record<string, ProductSearchSort> = {
    "-created_at": "newest",
    created_at: "oldest",
    title: "title_asc",
    "-title": "title_desc",
    price_asc: "price_asc",
    price_desc: "price_desc"
}

export default defineEventHandler(async (event) => {
    const query = getQuery(event)
    const listingParams = parseListingParams(query, { categoryIdsParam: "child_category_ids", defaultLimit: DEFAULT_LIMIT })
    const requestedOrder = query.order ? String(query.order) : DEFAULT_ORDER

    setHeader(event, "Cache-Control", "no-store")

    try {
        const { products, count, facets, priceRange } = await fetchProductListing(event, {
            ...listingParams,
            q: "",
            scopeCategoryId: query.category_id ? String(query.category_id) : null,
            sort: ORDER_TO_SORT[requestedOrder] ?? ORDER_TO_SORT[DEFAULT_ORDER]!,
            suggest: false,
            fields: PRODUCT_CARD_FIELDS
        })

        return { products: products.map(toProductCard), count, facets, priceRange }
    } catch (error: unknown) {
        throw toUpstreamError(error, "Failed to fetch category products")
    }
})
