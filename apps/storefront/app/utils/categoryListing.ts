import type { LocationQuery, LocationQueryRaw, LocationQueryValue } from "vue-router"
import type { CategorySortOption } from "~/types/category-listing"

// The category listing's filters and sort live in the URL, which is their only source of truth:
// the page reads them with parseCategoryListingQuery and changes them by replacing the query.

export const categorySortOptions: CategorySortOption[] = [
    { text: "From latest", value: "-created_at" },
    { text: "From oldest", value: "created_at" },
    { text: "Price: Low to high", value: "price_asc" },
    { text: "Price: High to low", value: "price_desc" },
    { text: "Title: A → Z", value: "title" },
    { text: "Title: Z → A", value: "-title" }
]

export const DEFAULT_CATEGORY_SORT = categorySortOptions[0]!.value

export type CategoryListingFilters = {
    childCategoryIds: string[]
    collectionIds: string[]
    typeIds: string[]
    tagIds: string[]
    minPrice: number | null
    maxPrice: number | null
    inStockOnly: boolean
}

export type CategoryListingState = CategoryListingFilters & {
    sort: string
}

// The id-list filters, each with the query key it is stored under.
export const CATEGORY_LIST_FILTERS = {
    childCategoryIds: "subcategories",
    collectionIds: "collections",
    typeIds: "types",
    tagIds: "tags"
} as const satisfies Record<string, string>

export type CategoryListFilterKey = keyof typeof CATEGORY_LIST_FILTERS

export const EMPTY_CATEGORY_FILTERS: CategoryListingFilters = {
    childCategoryIds: [],
    collectionIds: [],
    typeIds: [],
    tagIds: [],
    minPrice: null,
    maxPrice: null,
    inStockOnly: false
}

export type QueryValue = LocationQueryValue | LocationQueryValue[] | undefined

export function parseList(value: QueryValue): string[] {
    const values = Array.isArray(value) ? value : [value]
    return values.flatMap((item) => (typeof item === "string" ? item.split(",") : [])).map((item) => item.trim()).filter(Boolean)
}

export function parseAmount(value: QueryValue): number | null {
    const rawValue = Array.isArray(value) ? value[0] : value

    if (typeof rawValue !== "string" || rawValue.trim() === "") {
        return null
    }

    const amount = Number(rawValue)
    return Number.isFinite(amount) && amount >= 0 ? amount : null
}

function parseSort(value: QueryValue): string {
    const sort = Array.isArray(value) ? value[0] : value
    return categorySortOptions.find((option) => option.value === sort)?.value ?? DEFAULT_CATEGORY_SORT
}

export function parseCategoryListingQuery(query: LocationQuery): CategoryListingState {
    return {
        sort: parseSort(query.sort),
        childCategoryIds: parseList(query[CATEGORY_LIST_FILTERS.childCategoryIds]),
        collectionIds: parseList(query[CATEGORY_LIST_FILTERS.collectionIds]),
        typeIds: parseList(query[CATEGORY_LIST_FILTERS.typeIds]),
        tagIds: parseList(query[CATEGORY_LIST_FILTERS.tagIds]),
        minPrice: parseAmount(query.min_price),
        maxPrice: parseAmount(query.max_price),
        inStockOnly: query.stock === "1"
    }
}

// The query for a state and page, leaving defaults out so the plain listing keeps a clean URL.
export function toCategoryListingQuery(state: CategoryListingState, page = 1): LocationQueryRaw {
    const query: LocationQueryRaw = {}

    if (page > 1) {
        query.page = String(page)
    }

    if (state.sort !== DEFAULT_CATEGORY_SORT) {
        query.sort = state.sort
    }

    for (const [key, queryKey] of Object.entries(CATEGORY_LIST_FILTERS) as [CategoryListFilterKey, string][]) {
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

// A listing page's own URL: the path, plus ?page= after the first page.
export function listingPagePath(path: string, page: number): string {
    return page > 1 ? `${path}?page=${page}` : path
}
