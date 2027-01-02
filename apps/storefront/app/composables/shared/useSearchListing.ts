import type { SearchResponse } from "~/types/interfaces"

import { useApi } from "~/composables/shared/useApi"
import { useListingResults } from "~/composables/shared/useListingResults"
import { LISTING_PAGE_SIZE, useListingUrlState } from "~/composables/shared/useListingUrlState"
import { MIN_SEARCH_LENGTH } from "~/composables/shared/useProductSearch"
import { EMPTY_CATEGORY_FILTERS, toListingFilterParams } from "~/utils/categoryListing"
import { parseSearchListingQuery, searchSortOptions, toSearchListingQuery } from "~/utils/searchListing"


// The search results page, following the term, filters, sort and page in the URL as category pages do.
// Await it: it resolves once the first page loads.
export async function useSearchListing() {
    const { t } = useNuxtApp().$i18n
    const { regionStoreId, selectedCountryCode, status: regionStatus } = storeToRefs(useRegionStore())
    const { state, currentPage, offset, navigate, stateModel, selectedPrice, pageHref, clearAllFilters, removeFilterChip } = useListingUrlState({
        parse: parseSearchListingQuery,
        toQuery: toSearchListingQuery
    })

    const queryText = computed<string>(() => state.value.q)
    const hasValidQuery = computed<boolean>(() => queryText.value.length >= MIN_SEARCH_LENGTH)

    const canLoad = computed<boolean>(
        () => hasValidQuery.value && regionStatus.value === "ready" && Boolean(regionStoreId.value) && Boolean(selectedCountryCode.value)
    )

    const searchQuery = computed(() => ({
        region_id: regionStoreId.value ?? undefined,
        country_code: selectedCountryCode.value ?? undefined,
        limit: LISTING_PAGE_SIZE,
        offset: offset.value,
        sort: state.value.sort,
        ...toListingFilterParams(state.value, "category_ids")
    }))
    const searchBody = computed(() => ({ q: queryText.value }))

    const request = useApi<SearchResponse>("/api/search", {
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

    const { products, facets, totalPages, regionUnavailable, errorMessage, priceBounds, activeFilterChips, activeFilterCount, countLabel, paginationLabel } =
        useListingResults({ data, error, filters: state, offset, loadErrorMessage: t("search.loadError") })

    // A page past the last one; a term too short to search, or a region not yet ready, has no pages to compare against.
    // Nor do results still loading: `data` holds the previous search's until then.
    const isPageOutOfRange = computed<boolean>(() => status.value === "success" && canLoad.value && currentPage.value > totalPages.value)
    // Loading also covers waiting for the region, which the first request needs.
    const loading = computed<boolean>(() => hasValidQuery.value && (status.value === "pending" || (!data.value && !errorMessage.value)))

    const statusText = computed<string>(() => {
        if (loading.value) {
            return products.value.length ? t("listing.updating") : t("search.searching")
        }

        return t("search.found", { count: countLabel.value })
    })

    // A new term keeps the sort but starts without filters, which may not fit the new results.
    function submitQuery(q: string): void {
        const nextQuery = q.trim()

        if (nextQuery.length >= MIN_SEARCH_LENGTH) {
            void navigate({ ...EMPTY_CATEGORY_FILTERS, q: nextQuery, sort: state.value.sort }, 1, "push")
        }
    }

    await request

    return {
        queryText,
        hasValidQuery,
        products,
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
        countLabel,
        statusText,
        paginationLabel,
        pageHref,
        retry: () => refresh(),
        submitQuery,
        clearAllFilters,
        removeFilterChip
    }
}
