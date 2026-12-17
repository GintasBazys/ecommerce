import type { LocationQuery, LocationQueryRaw } from "vue-router"
import type { CategorySortOption } from "~/types/category-listing"

import { type CategoryListingState, type ListingQueryCodec, parseListingQuery, toListingQuery } from "~/utils/categoryListing"

// The search page's term, filters and sort live in the URL, like the category listing's. The filter
// state reuses the category listing's shape so its filter panel and chips work unchanged;
// `childCategoryIds` holds the selected categories (any category, not only subcategories).

export const searchSortOptions: CategorySortOption[] = [
    { labelKey: "listing.sort.relevance", value: "relevance" },
    { labelKey: "listing.sort.newest", value: "newest" },
    { labelKey: "listing.sort.priceAsc", value: "price_asc" },
    { labelKey: "listing.sort.priceDesc", value: "price_desc" }
]

export const DEFAULT_SEARCH_SORT = searchSortOptions[0]!.value

export type SearchListingState = CategoryListingState & {
    q: string
}

const SEARCH_LISTING_CODEC: ListingQueryCodec = {
    sortOptions: searchSortOptions,
    listKeys: { childCategoryIds: "categories", collectionIds: "collections", typeIds: "types", tagIds: "tags" }
}

export function parseSearchListingQuery(query: LocationQuery): SearchListingState {
    const q = Array.isArray(query.q) ? query.q[0] : query.q

    return { q: typeof q === "string" ? q.trim() : "", ...parseListingQuery(query, SEARCH_LISTING_CODEC) }
}

// The query for a state and page; the term always, the rest only where it differs from the defaults.
export function toSearchListingQuery(state: SearchListingState, page = 1): LocationQueryRaw {
    return { q: state.q, ...toListingQuery(state, page, SEARCH_LISTING_CODEC) }
}
