import type { ProductCategoryDTO } from "@medusajs/types"
import type { Ref, WritableComputedRef } from "vue"
import type { ActiveCategoryFilterChip, CategoryPriceBounds, CategoryProductsFacets, CategoryProductsResponse, FacetItem } from "~/types/category-listing"

import {
    type CategoryListFilterKey,
    type CategoryListingState,
    categorySortOptions,
    DEFAULT_CATEGORY_SORT,
    EMPTY_CATEGORY_FILTERS,
    parseCategoryListingQuery,
    toCategoryListingQuery
} from "~/utils/categoryListing"
import { DEFAULT_CURENCY } from "~/utils/consts"
import { formatPrice } from "~/utils/formatPrice"
import { getErrorMessages } from "~/utils/messages"
import { parsePageQuery } from "~/utils/pagination"

type UseCategoryListingOptions = {
    category: Readonly<Ref<ProductCategoryDTO | null>>
    isAllProductsPage: Readonly<Ref<boolean>>
}

export type CategoryPriceSelection = {
    min: number | null
    max: number | null
}

// What the last reload was for, so the toolbar can say what is loading.
type LoadReason = "initial" | "sort" | "filters" | "page"

// Divides evenly into the 2, 3 and 4 column grids.
export const CATEGORY_PAGE_SIZE = 24
const LOAD_ERROR = "We could not load products right now. Please try again."
const EMPTY_FACETS: CategoryProductsFacets = { categories: [], collections: [], types: [], tags: [] }

// Chip labels for the id-list filters, in the order the chips are shown.
const LIST_CHIPS: { filter: CategoryListFilterKey; facet: keyof CategoryProductsFacets; fallbackLabel: string }[] = [
    { filter: "childCategoryIds", facet: "categories", fallbackLabel: "Selected category" },
    { filter: "typeIds", facet: "types", fallbackLabel: "Selected type" },
    { filter: "collectionIds", facet: "collections", fallbackLabel: "Selected collection" },
    { filter: "tagIds", facet: "tags", fallbackLabel: "Selected tag" }
]

// The product listing of a category page. Filters, sort and page live in the URL; every control writes
// the URL and the listing follows it, so back/forward, shared links and the server render all agree.
// Products load through useFetch, so the server's result is reused on hydration instead of fetched again.
// Await it: it resolves once the first page of products has loaded (or failed to).
export async function useCategoryListing({ category, isAllProductsPage }: UseCategoryListingOptions) {
    const route = useRoute()
    const router = useRouter()
    const { regionStoreId, selectedCountryCode, status: regionStatus } = storeToRefs(useRegionStore())
    const { currentLocale } = storeToRefs(useLocaleStore())

    // A change being written to the URL. It shows at once (a ticked box stays ticked), and further changes
    // made before the URL catches up build on it instead of on the stale URL.
    const pending = shallowRef<{ state: CategoryListingState; page: number } | null>(null)
    let lastNavigation = 0

    const state = computed<CategoryListingState>(() => pending.value?.state ?? parseCategoryListingQuery(route.query))
    const currentPage = computed<number>(() => pending.value?.page ?? parsePageQuery(route.query.page))
    const offset = computed<number>(() => (currentPage.value - 1) * CATEGORY_PAGE_SIZE)

    async function navigate(nextState: CategoryListingState, page: number): Promise<void> {
        const navigation = ++lastNavigation
        pending.value = { state: nextState, page }

        try {
            await router.replace({ query: toCategoryListingQuery(nextState, page) })
        } finally {
            if (navigation === lastNavigation) {
                pending.value = null
            }
        }
    }

    // Any change to the filters or sort starts again from the first page.
    function setState(nextState: CategoryListingState): void {
        void navigate(nextState, 1)
    }

    function stateModel<K extends "sort" | CategoryListFilterKey | "inStockOnly">(key: K): WritableComputedRef<CategoryListingState[K]> {
        return computed<CategoryListingState[K]>({
            get: () => state.value[key],
            set: (value) => {
                const nextState = { ...state.value }
                nextState[key] = value
                setState(nextState)
            }
        })
    }

    // Both ends of the price range change together, so a preset is one navigation rather than two.
    const selectedPrice = computed<CategoryPriceSelection>({
        get: () => ({ min: state.value.minPrice, max: state.value.maxPrice }),
        set: ({ min, max }) => setState({ ...state.value, minPrice: min, maxPrice: max })
    })

    const canLoad = computed<boolean>(
        () =>
            regionStatus.value === "ready" &&
            Boolean(regionStoreId.value) &&
            Boolean(selectedCountryCode.value) &&
            (isAllProductsPage.value || Boolean(category.value?.id))
    )

    const productQuery = computed(() => ({
        category_id: isAllProductsPage.value ? undefined : category.value?.id,
        region_id: regionStoreId.value ?? undefined,
        country_code: selectedCountryCode.value ?? undefined,
        limit: CATEGORY_PAGE_SIZE,
        offset: offset.value,
        order: state.value.sort,
        child_category_ids: state.value.childCategoryIds.join(",") || undefined,
        collection_ids: state.value.collectionIds.join(",") || undefined,
        type_ids: state.value.typeIds.join(",") || undefined,
        tag_ids: state.value.tagIds.join(",") || undefined,
        in_stock_only: state.value.inStockOnly ? "true" : undefined,
        min_price: state.value.minPrice ?? undefined,
        max_price: state.value.maxPrice ?? undefined
    }))

    const request = useFetch<CategoryProductsResponse>("/api/products/category-products", {
        key: `category-products:${route.path}`,
        query: productQuery,
        immediate: canLoad.value,
        watch: false
    })
    const { data, status, error, refresh } = request

    const loadReason = ref<LoadReason>("initial")

    // Reload when the request changes (filters, sort, page, region) or once the region is ready. Query
    // parameters the listing ignores, such as utm_source, leave the request unchanged and reload nothing.
    watch([() => JSON.stringify(productQuery.value), canLoad], ([queryKey, ready], [previousQueryKey]) => {
        if (!ready || (queryKey === previousQueryKey && data.value)) {
            return
        }

        loadReason.value = getLoadReason(queryKey, previousQueryKey)
        void refresh()
    })

    function getLoadReason(queryKey: string, previousQueryKey: string): LoadReason {
        if (!data.value) {
            return "initial"
        }

        const next = JSON.parse(queryKey) as Record<string, unknown>
        const previous = JSON.parse(previousQueryKey) as Record<string, unknown>

        if (next.order !== previous.order) {
            return "sort"
        }

        const onlyPageChanged = JSON.stringify({ ...next, offset: 0 }) === JSON.stringify({ ...previous, offset: 0 })
        return onlyPageChanged ? "page" : "filters"
    }

    const products = computed<CategoryProductsResponse["products"]>(() => data.value?.products ?? [])
    const totalCount = computed<number>(() => data.value?.count ?? 0)
    const facets = computed<CategoryProductsFacets>(() => data.value?.facets ?? EMPTY_FACETS)
    const totalPages = computed<number>(() => Math.max(1, Math.ceil(totalCount.value / CATEGORY_PAGE_SIZE)))

    const regionUnavailable = computed<boolean>(() => regionStatus.value === "error")
    const errorMessage = computed<string | null>(() => {
        if (regionUnavailable.value) {
            return getErrorMessages(currentLocale.value).region.description
        }

        return error.value ? LOAD_ERROR : null
    })
    // Loading also covers waiting for the region, which the first request needs.
    const loading = computed<boolean>(() => status.value === "pending" || (!data.value && !errorMessage.value))

    // A page past the last one (an old or hand-edited ?page=).
    const isPageOutOfRange = computed<boolean>(() => Boolean(data.value) && currentPage.value > totalPages.value)

    const currencyCode = computed<string>(() => data.value?.priceRange?.currencyCode?.toUpperCase() || DEFAULT_CURENCY)
    // The price filter's span; none until the listing reports a range.
    const priceBounds = computed<CategoryPriceBounds | null>(() => {
        const min = data.value?.priceRange?.min ?? null
        const max = data.value?.priceRange?.max ?? null
        return min !== null && max !== null ? { min, max, currencyCode: currencyCode.value } : null
    })

    // Only the category's direct subcategories are offered as a filter.
    const childCategoryFacets = computed<FacetItem[]>(() => {
        const childIds = new Set(isAllProductsPage.value ? [] : (category.value?.category_children ?? []).map((child) => child.id))
        return facets.value.categories.filter((item) => childIds.has(item.id))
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

    // One chip per applied filter, so the chips double as the count.
    const activeFilterCount = computed<number>(() => activeFilterChips.value.length)
    const hasFacetedQuery = computed<boolean>(() => activeFilterCount.value > 0 || state.value.sort !== DEFAULT_CATEGORY_SORT)

    const countLabel = computed<string>(() => `${totalCount.value} ${totalCount.value === 1 ? "product" : "products"}`)
    // One line for the toolbar: what is loading, or how many products there are.
    const statusText = computed<string>(() => {
        if (!loading.value) {
            return countLabel.value
        }

        if (!products.value.length || loadReason.value === "initial") {
            return "Loading products…"
        }

        if (loadReason.value === "sort") {
            return "Updating sort order…"
        }

        return loadReason.value === "page" ? `Loading page ${currentPage.value}…` : "Updating results…"
    })
    const paginationLabel = computed<string>(() => {
        const first = Math.min(offset.value + 1, totalCount.value)
        const last = Math.min(offset.value + CATEGORY_PAGE_SIZE, totalCount.value)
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

    // Page links keep the active filters and sort.
    function pageHref(page: number): string {
        return router.resolve({ path: route.path, query: toCategoryListingQuery(state.value, page) }).href
    }

    function clearAllFilters(): void {
        setState({ ...EMPTY_CATEGORY_FILTERS, sort: state.value.sort })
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
        products,
        totalCount,
        loading,
        errorMessage,
        regionUnavailable,
        facets,
        priceBounds,
        sortOptions: categorySortOptions,
        sortOption: stateModel("sort"),
        selectedChildCategoryIds: stateModel("childCategoryIds"),
        selectedCollectionIds: stateModel("collectionIds"),
        selectedTypeIds: stateModel("typeIds"),
        selectedTagIds: stateModel("tagIds"),
        inStockOnly: stateModel("inStockOnly"),
        selectedPrice,
        currentPage,
        totalPages,
        offset,
        isPageOutOfRange,
        activeFilterCount,
        activeFilterChips,
        childCategoryFacets,
        hasFacetedQuery,
        countLabel,
        statusText,
        paginationLabel,
        pageHref,
        retry: () => refresh(),
        clearAllFilters,
        removeFilterChip
    }
}
