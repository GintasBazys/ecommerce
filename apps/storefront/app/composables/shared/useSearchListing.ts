import type { WritableComputedRef } from "vue"
import type { CategoryPriceSelection } from "~/composables/category/useCategoryListing"
import type { ActiveCategoryFilterChip, CategoryPriceBounds, CategoryProductsFacets } from "~/types/category-listing"
import type { SearchResponse } from "~/types/interfaces"

import { MIN_SEARCH_LENGTH } from "~/composables/shared/useProductSearch"
import { type CategoryListFilterKey, EMPTY_CATEGORY_FILTERS } from "~/utils/categoryListing"
import { DEFAULT_CURENCY } from "~/utils/consts"
import { ERROR_MESSAGES } from "~/utils/errorMessages"
import { formatPrice } from "~/utils/formatPrice"
import { parsePageQuery } from "~/utils/pagination"
import { parseSearchListingQuery, type SearchListingState, searchSortOptions, toSearchListingQuery } from "~/utils/searchListing"

// Divides evenly into the 2, 3 and 4 column grids.
export const SEARCH_PAGE_SIZE = 24
const LOAD_ERROR = "We could not load search results right now. Please try again."
const EMPTY_FACETS: CategoryProductsFacets = { categories: [], collections: [], types: [], tags: [] }

// Chip labels for the id-list filters, in the order the chips are shown.
const LIST_CHIPS: { filter: CategoryListFilterKey; facet: keyof CategoryProductsFacets; fallbackLabel: string }[] = [
    { filter: "childCategoryIds", facet: "categories", fallbackLabel: "Selected category" },
    { filter: "typeIds", facet: "types", fallbackLabel: "Selected type" },
    { filter: "collectionIds", facet: "collections", fallbackLabel: "Selected collection" },
    { filter: "tagIds", facet: "tags", fallbackLabel: "Selected tag" }
]

// The search results page. The term, filters, sort and page live in the URL, which every control
// writes and the results follow, as on category pages. Await it: it resolves once the first page loads.
export async function useSearchListing() {
    const route = useRoute()
    const router = useRouter()
    const { regionStoreId, selectedCountryCode, status: regionStatus } = storeToRefs(useRegionStore())

    // A change being written to the URL, shown at once so quick successive changes build on each other.
    const pending = shallowRef<{ state: SearchListingState; page: number } | null>(null)
    let lastNavigation = 0

    const state = computed<SearchListingState>(() => pending.value?.state ?? parseSearchListingQuery(route.query))
    const currentPage = computed<number>(() => pending.value?.page ?? parsePageQuery(route.query.page))
    const offset = computed<number>(() => (currentPage.value - 1) * SEARCH_PAGE_SIZE)
    const queryText = computed<string>(() => state.value.q)
    const hasValidQuery = computed<boolean>(() => queryText.value.length >= MIN_SEARCH_LENGTH)

    async function navigate(nextState: SearchListingState, page: number, mode: "push" | "replace" = "replace"): Promise<void> {
        const navigation = ++lastNavigation
        pending.value = { state: nextState, page }

        try {
            await router[mode]({ path: "/search", query: toSearchListingQuery(nextState, page) })
        } finally {
            if (navigation === lastNavigation) {
                pending.value = null
            }
        }
    }

    // Any change to the filters or sort starts again from the first page.
    function setState(nextState: SearchListingState): void {
        void navigate(nextState, 1)
    }

    function stateModel<K extends "sort" | CategoryListFilterKey | "inStockOnly">(key: K): WritableComputedRef<SearchListingState[K]> {
        return computed<SearchListingState[K]>({
            get: () => state.value[key],
            set: (value) => {
                const nextState = { ...state.value }
                nextState[key] = value
                setState(nextState)
            }
        })
    }

    const selectedPrice = computed<CategoryPriceSelection>({
        get: () => ({ min: state.value.minPrice, max: state.value.maxPrice }),
        set: ({ min, max }) => setState({ ...state.value, minPrice: min, maxPrice: max })
    })

    const regionUnavailable = computed<boolean>(() => regionStatus.value === "error")
    const canLoad = computed<boolean>(
        () => hasValidQuery.value && regionStatus.value === "ready" && Boolean(regionStoreId.value) && Boolean(selectedCountryCode.value)
    )

    const searchQuery = computed(() => ({
        region_id: regionStoreId.value ?? undefined,
        country_code: selectedCountryCode.value ?? undefined,
        limit: SEARCH_PAGE_SIZE,
        offset: offset.value,
        sort: state.value.sort,
        category_ids: state.value.childCategoryIds.join(",") || undefined,
        collection_ids: state.value.collectionIds.join(",") || undefined,
        type_ids: state.value.typeIds.join(",") || undefined,
        tag_ids: state.value.tagIds.join(",") || undefined,
        in_stock_only: state.value.inStockOnly ? "true" : undefined,
        min_price: state.value.minPrice ?? undefined,
        max_price: state.value.maxPrice ?? undefined
    }))
    const searchBody = computed(() => ({ q: queryText.value }))

    const request = useFetch<SearchResponse>("/api/search", {
        key: "search-results",
        method: "POST",
        query: searchQuery,
        body: searchBody,
        immediate: canLoad.value,
        watch: false
    })
    const { data, status, error, refresh } = request

    // Reload when the request changes or once the region is ready; parameters the search ignores reload nothing.
    watch([() => JSON.stringify([searchQuery.value, searchBody.value]), canLoad], ([requestKey, ready], [previousRequestKey]) => {
        if (!ready || (requestKey === previousRequestKey && data.value)) {
            return
        }

        void refresh()
    })

    const products = computed<SearchResponse["products"]>(() => (canLoad.value ? (data.value?.products ?? []) : []))
    const totalCount = computed<number>(() => (canLoad.value ? (data.value?.count ?? 0) : 0))
    const facets = computed<CategoryProductsFacets>(() => data.value?.facets ?? EMPTY_FACETS)
    const totalPages = computed<number>(() => Math.max(1, Math.ceil(totalCount.value / SEARCH_PAGE_SIZE)))
    const isPageOutOfRange = computed<boolean>(() => Boolean(data.value) && canLoad.value && currentPage.value > totalPages.value)

    const errorMessage = computed<string | null>(() => {
        if (regionUnavailable.value) {
            return ERROR_MESSAGES.region.description
        }

        return error.value ? LOAD_ERROR : null
    })
    // Loading also covers waiting for the region, which the first request needs.
    const loading = computed<boolean>(() => hasValidQuery.value && (status.value === "pending" || (!data.value && !errorMessage.value)))

    const currencyCode = computed<string>(() => data.value?.priceRange?.currencyCode?.toUpperCase() || DEFAULT_CURENCY)
    const priceBounds = computed<CategoryPriceBounds | null>(() => {
        const min = data.value?.priceRange?.min ?? null
        const max = data.value?.priceRange?.max ?? null
        return min !== null && max !== null ? { min, max, currencyCode: currencyCode.value } : null
    })

    const activeFilterChips = computed<ActiveCategoryFilterChip[]>(() => {
        const chips: ActiveCategoryFilterChip[] = LIST_CHIPS.flatMap(({ filter, facet, fallbackLabel }) => {
            const labels = new Map(facets.value[facet].map((item) => [item.id, item.label]))
            return state.value[filter].map(
                (value): ActiveCategoryFilterChip => ({ id: `${filter}-${value}`, label: labels.get(value) || fallbackLabel, kind: "list", filter, value })
            )
        })

        if (state.value.inStockOnly) {
            chips.push({ id: "stock", label: "In stock", kind: "stock" })
        }

        const priceLabel = buildPriceChipLabel(state.value.minPrice, state.value.maxPrice)

        if (priceLabel) {
            chips.push({ id: "price", label: priceLabel, kind: "price" })
        }

        return chips
    })
    const activeFilterCount = computed<number>(() => activeFilterChips.value.length)

    const statusText = computed<string>(() => {
        if (loading.value) {
            return products.value.length ? "Updating results…" : "Searching…"
        }

        return `${totalCount.value} ${totalCount.value === 1 ? "product" : "products"} found`
    })
    const paginationLabel = computed<string>(() => {
        const first = Math.min(offset.value + 1, totalCount.value)
        const last = Math.min(offset.value + SEARCH_PAGE_SIZE, totalCount.value)
        return `Showing ${first}–${last} of ${totalCount.value} products`
    })

    function buildPriceChipLabel(min: number | null, max: number | null): string | null {
        if (min !== null && max !== null) {
            return `Price: ${formatPrice(min, currencyCode.value)} - ${formatPrice(max, currencyCode.value)}`
        }

        if (min !== null) {
            return `Price: from ${formatPrice(min, currencyCode.value)}`
        }

        return max !== null ? `Price: up to ${formatPrice(max, currencyCode.value)}` : null
    }

    function pageHref(page: number): string {
        return router.resolve({ path: "/search", query: toSearchListingQuery(state.value, page) }).href
    }

    // A new term keeps the sort but starts without filters, which may not fit the new results.
    function submitQuery(q: string): void {
        const nextQuery = q.trim()

        if (nextQuery.length >= MIN_SEARCH_LENGTH) {
            void navigate({ ...EMPTY_CATEGORY_FILTERS, q: nextQuery, sort: state.value.sort }, 1, "push")
        }
    }

    function clearAllFilters(): void {
        setState({ ...EMPTY_CATEGORY_FILTERS, q: state.value.q, sort: state.value.sort })
    }

    function removeFilterChip(chip: ActiveCategoryFilterChip): void {
        if (chip.kind === "list") {
            setState({ ...state.value, [chip.filter]: state.value[chip.filter].filter((id) => id !== chip.value) })
        } else if (chip.kind === "price") {
            setState({ ...state.value, minPrice: null, maxPrice: null })
        } else {
            setState({ ...state.value, inStockOnly: false })
        }
    }

    await request

    return {
        queryText,
        hasValidQuery,
        products,
        totalCount,
        loading,
        errorMessage,
        regionUnavailable,
        facets,
        priceBounds,
        sortOptions: searchSortOptions,
        sortOption: stateModel("sort"),
        selectedCategoryIds: stateModel("childCategoryIds"),
        selectedCollectionIds: stateModel("collectionIds"),
        selectedTypeIds: stateModel("typeIds"),
        selectedTagIds: stateModel("tagIds"),
        inStockOnly: stateModel("inStockOnly"),
        selectedPrice,
        currentPage,
        totalPages,
        isPageOutOfRange,
        activeFilterCount,
        activeFilterChips,
        statusText,
        paginationLabel,
        pageHref,
        retry: () => refresh(),
        submitQuery,
        clearAllFilters,
        removeFilterChip
    }
}
