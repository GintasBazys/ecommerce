import type { LocationQuery, LocationQueryRaw } from "vue-router"
import type { CategorySortOption } from "~/types/category-listing"

import { type CategoryListFilterKey, type CategoryListingFilters, type QueryValue, parseAmount, parseList } from "~/utils/categoryListing"

// The search page's term, filters and sort live in the URL, like the category listing's. The filter
// state reuses the category listing's shape so its filter panel and chips work unchanged;
// `childCategoryIds` holds the selected categories (any category, not only subcategories).

export const searchSortOptions: CategorySortOption[] = [
    { text: "Relevance", value: "relevance" },
    { text: "Newest", value: "newest" },
    { text: "Price: Low to high", value: "price_asc" },
    { text: "Price: High to low", value: "price_desc" }
]

export const DEFAULT_SEARCH_SORT = searchSortOptions[0]!.value

export type SearchListingState = CategoryListingFilters & {
    q: string
    sort: string
}

// The id-list filters, each with the query key it is stored under.
const SEARCH_LIST_FILTERS = {
    childCategoryIds: "categories",
    collectionIds: "collections",
    typeIds: "types",
    tagIds: "tags"
} as const satisfies Record<CategoryListFilterKey, string>

function parseText(value: QueryValue): string {
    const text = Array.isArray(value) ? value[0] : value
    return typeof text === "string" ? text.trim() : ""
}

function parseSort(value: QueryValue): string {
    const sort = parseText(value)
    return searchSortOptions.find((option) => option.value === sort)?.value ?? DEFAULT_SEARCH_SORT
}

export function parseSearchListingQuery(query: LocationQuery): SearchListingState {
    return {
        q: parseText(query.q),
        sort: parseSort(query.sort),
        childCategoryIds: parseList(query[SEARCH_LIST_FILTERS.childCategoryIds]),
        collectionIds: parseList(query[SEARCH_LIST_FILTERS.collectionIds]),
        typeIds: parseList(query[SEARCH_LIST_FILTERS.typeIds]),
        tagIds: parseList(query[SEARCH_LIST_FILTERS.tagIds]),
        minPrice: parseAmount(query.min_price),
        maxPrice: parseAmount(query.max_price),
        inStockOnly: query.stock === "1"
    }
}

// The query for a state and page, leaving defaults out so a plain search keeps a clean URL.
export function toSearchListingQuery(state: SearchListingState, page = 1): LocationQueryRaw {
    const query: LocationQueryRaw = { q: state.q }

    if (page > 1) {
        query.page = String(page)
    }

    if (state.sort !== DEFAULT_SEARCH_SORT) {
        query.sort = state.sort
    }

    for (const [key, queryKey] of Object.entries(SEARCH_LIST_FILTERS) as [CategoryListFilterKey, string][]) {
        if (state[key].length) {
            query[queryKey] = state[key].join(",")
        }
    }

    if (state.inStockOnly) {
        query.stock = "1"
    }

    if (state.minPrice !== null) {
        query.min_price = String(state.minPrice)
    }

    if (state.maxPrice !== null) {
        query.max_price = String(state.maxPrice)
    }

    return query
}
