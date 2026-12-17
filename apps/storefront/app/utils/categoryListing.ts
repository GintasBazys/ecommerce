import type { LocationQuery, LocationQueryRaw, LocationQueryValue } from "vue-router"
import type { ActiveCategoryFilterChip, CategorySortOption, ListingFacets } from "~/types/category-listing"
import type { Translate } from "~/types/i18n"

import { formatPrice } from "~/utils/formatPrice"

// The category listing's filters and sort live in the URL, which is their only source of truth:
// the page reads them with parseCategoryListingQuery and changes them by replacing the query.

export const categorySortOptions: CategorySortOption[] = [
    { labelKey: "listing.sort.latest", value: "-created_at" },
    { labelKey: "listing.sort.oldest", value: "created_at" },
    { labelKey: "listing.sort.priceAsc", value: "price_asc" },
    { labelKey: "listing.sort.priceDesc", value: "price_desc" },
    { labelKey: "listing.sort.titleAsc", value: "title" },
    { labelKey: "listing.sort.titleDesc", value: "-title" }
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

// The id-list filters, each with the query key the category page stores it under.
const CATEGORY_LIST_FILTERS = {
    childCategoryIds: "subcategories",
    collectionIds: "collections",
    typeIds: "types",
    tagIds: "tags"
} as const satisfies Record<string, string>

export type CategoryListFilterKey = keyof typeof CATEGORY_LIST_FILTERS

// How a listing page keeps its state in the URL: its sort options (the first is the default) and the
// query key each id-list filter is stored under; the search page names its categories differently.
export type ListingQueryCodec = {
    sortOptions: CategorySortOption[]
    listKeys: Record<CategoryListFilterKey, string>
}

const CATEGORY_LISTING_CODEC: ListingQueryCodec = { sortOptions: categorySortOptions, listKeys: CATEGORY_LIST_FILTERS }

export const EMPTY_CATEGORY_FILTERS: CategoryListingFilters = {
    childCategoryIds: [],
    collectionIds: [],
    typeIds: [],
    tagIds: [],
    minPrice: null,
    maxPrice: null,
    inStockOnly: false
}

type QueryValue = LocationQueryValue | LocationQueryValue[] | undefined

function parseList(value: QueryValue): string[] {
    const values = Array.isArray(value) ? value : [value]
    return values.flatMap((item) => (typeof item === "string" ? item.split(",") : [])).map((item) => item.trim()).filter(Boolean)
}

function parseAmount(value: QueryValue): number | null {
    const rawValue = Array.isArray(value) ? value[0] : value

    if (typeof rawValue !== "string" || rawValue.trim() === "") {
        return null
    }

    const amount = Number(rawValue)
    return Number.isFinite(amount) && amount >= 0 ? amount : null
}

// The sort and filters in a listing URL, shared by the category and search pages.
export function parseListingQuery(query: LocationQuery, { sortOptions, listKeys }: ListingQueryCodec): CategoryListingState {
    const sort = Array.isArray(query.sort) ? query.sort[0] : query.sort

    return {
        sort: sortOptions.find((option) => option.value === sort)?.value ?? sortOptions[0]!.value,
        childCategoryIds: parseList(query[listKeys.childCategoryIds]),
        collectionIds: parseList(query[listKeys.collectionIds]),
        typeIds: parseList(query[listKeys.typeIds]),
        tagIds: parseList(query[listKeys.tagIds]),
        minPrice: parseAmount(query.min_price),
        maxPrice: parseAmount(query.max_price),
        inStockOnly: query.stock === "1"
    }
}

// The URL query for a state and page, leaving defaults out so the plain listing keeps a clean URL.
export function toListingQuery(state: CategoryListingState, page: number, { sortOptions, listKeys }: ListingQueryCodec): LocationQueryRaw {
    const query: LocationQueryRaw = {}

    if (page > 1) {
        query.page = String(page)
    }

    if (state.sort !== sortOptions[0]!.value) {
        query.sort = state.sort
    }

    for (const [key, queryKey] of Object.entries(listKeys) as [CategoryListFilterKey, string][]) {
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

export function parseCategoryListingQuery(query: LocationQuery): CategoryListingState {
    return parseListingQuery(query, CATEGORY_LISTING_CODEC)
}

export function toCategoryListingQuery(state: CategoryListingState, page = 1): LocationQueryRaw {
    return toListingQuery(state, page, CATEGORY_LISTING_CODEC)
}

// The filters as the listing API routes' query parameters; the routes name the category filter differently.
export function toListingFilterParams(filters: CategoryListingFilters, categoryIdsParam: "child_category_ids" | "category_ids") {
    return {
        [categoryIdsParam]: filters.childCategoryIds.join(",") || undefined,
        collection_ids: filters.collectionIds.join(",") || undefined,
        type_ids: filters.typeIds.join(",") || undefined,
        tag_ids: filters.tagIds.join(",") || undefined,
        in_stock_only: filters.inStockOnly ? "true" : undefined,
        min_price: filters.minPrice ?? undefined,
        max_price: filters.maxPrice ?? undefined
    }
}

// The id-list filters, in the order the chips are shown, with the message key for a value missing from the facets.
const LIST_CHIPS: { filter: CategoryListFilterKey; facet: keyof ListingFacets; fallbackKey: string }[] = [
    { filter: "childCategoryIds", facet: "categories", fallbackKey: "listing.chips.category" },
    { filter: "typeIds", facet: "types", fallbackKey: "listing.chips.type" },
    { filter: "collectionIds", facet: "collections", fallbackKey: "listing.chips.collection" },
    { filter: "tagIds", facet: "tags", fallbackKey: "listing.chips.tag" }
]

function priceChipLabel(min: number | null, max: number | null, currencyCode: string, t: Translate): string | null {
    if (min !== null && max !== null) {
        return t("listing.chips.priceBetween", { min: formatPrice(min, currencyCode), max: formatPrice(max, currencyCode) })
    }

    if (min !== null) {
        return t("listing.chips.priceFrom", { min: formatPrice(min, currencyCode) })
    }

    return max !== null ? t("listing.chips.priceUpTo", { max: formatPrice(max, currencyCode) }) : null
}

// One removable chip per applied filter, labelled from the facets.
export function buildFilterChips(filters: CategoryListingFilters, facets: ListingFacets, currencyCode: string, t: Translate): ActiveCategoryFilterChip[] {
    const chips: ActiveCategoryFilterChip[] = LIST_CHIPS.flatMap(({ filter, facet, fallbackKey }) => {
        const labels = new Map(facets[facet].map((item) => [item.id, item.label]))
        return filters[filter].map(
            (value): ActiveCategoryFilterChip => ({ id: `${filter}-${value}`, label: labels.get(value) || t(fallbackKey), kind: "list", filter, value })
        )
    })

    if (filters.inStockOnly) {
        chips.push({ id: "stock", label: t("listing.chips.inStock"), kind: "stock" })
    }

    const priceLabel = priceChipLabel(filters.minPrice, filters.maxPrice, currencyCode, t)

    if (priceLabel) {
        chips.push({ id: "price", label: priceLabel, kind: "price" })
    }

    return chips
}

// The state with a chip's filter removed.
export function withoutFilterChip<State extends CategoryListingFilters>(state: State, chip: ActiveCategoryFilterChip): State {
    if (chip.kind === "list") {
        return { ...state, [chip.filter]: state[chip.filter].filter((id) => id !== chip.value) }
    }

    return chip.kind === "price" ? { ...state, minPrice: null, maxPrice: null } : { ...state, inStockOnly: false }
}

// A listing page's own URL: the path, plus ?page= after the first page.
export function listingPagePath(path: string, page: number): string {
    return page > 1 ? `${path}?page=${page}` : path
}
