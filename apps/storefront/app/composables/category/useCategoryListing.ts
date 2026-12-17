import type { ProductCategoryDTO } from "@medusajs/types"
import type { Ref } from "vue"
import type { CategoryProductsResponse, FacetItem } from "~/types/category-listing"

import { useListingResults } from "~/composables/shared/useListingResults"
import { LISTING_PAGE_SIZE, useListingUrlState } from "~/composables/shared/useListingUrlState"
import { useMedusaLocale } from "~/composables/shared/useMedusaLocale"
import { categorySortOptions, DEFAULT_CATEGORY_SORT, parseCategoryListingQuery, toCategoryListingQuery, toListingFilterParams } from "~/utils/categoryListing"

type UseCategoryListingOptions = {
    category: Readonly<Ref<ProductCategoryDTO | null>>
    isAllProductsPage: Readonly<Ref<boolean>>
}

// What the last reload was for, so the toolbar can say what is loading.
type LoadReason = "initial" | "sort" | "filters" | "page"

const LOAD_ERROR = "We could not load products right now. Please try again."

// The product listing of a category page, following the filters, sort and page in the URL.
// Products load through useFetch, so the server's result is reused on hydration instead of fetched again.
// Await it: it resolves once the first page of products has loaded (or failed to).
export async function useCategoryListing({ category, isAllProductsPage }: UseCategoryListingOptions) {
    const route = useRoute()
    const { regionStoreId, selectedCountryCode, status: regionStatus } = storeToRefs(useRegionStore())
    const locale = useMedusaLocale()
    const { state, currentPage, offset, stateModel, selectedPrice, pageHref, clearAllFilters, removeFilterChip } = useListingUrlState({
        parse: parseCategoryListingQuery,
        toQuery: toCategoryListingQuery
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
        locale,
        limit: LISTING_PAGE_SIZE,
        offset: offset.value,
        order: state.value.sort,
        ...toListingFilterParams(state.value, "child_category_ids")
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

    const { products, totalCount, facets, totalPages, regionUnavailable, errorMessage, priceBounds, activeFilterChips, activeFilterCount, countLabel, paginationLabel } =
        useListingResults({ data, error, filters: state, offset, loadErrorMessage: LOAD_ERROR })

    // Loading also covers waiting for the region, which the first request needs.
    const loading = computed<boolean>(() => status.value === "pending" || (!data.value && !errorMessage.value))

    // A page past the last one (an old or hand-edited ?page=).
    const isPageOutOfRange = computed<boolean>(() => Boolean(data.value) && currentPage.value > totalPages.value)

    // Only the category's direct subcategories are offered as a filter.
    const childCategoryFacets = computed<FacetItem[]>(() => {
        const childIds = new Set(isAllProductsPage.value ? [] : (category.value?.category_children ?? []).map((child) => child.id))
        return facets.value.categories.filter((item) => childIds.has(item.id))
    })

    const hasFacetedQuery = computed<boolean>(() => activeFilterCount.value > 0 || state.value.sort !== DEFAULT_CATEGORY_SORT)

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
