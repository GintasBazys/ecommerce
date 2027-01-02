import type { AsyncDataRequestStatus } from "#app"
import type { Ref } from "vue"
import type { ActiveCategoryFilterChip, CategoryPriceBounds, ListingFacets } from "~/types/category-listing"
import type { CategoryListingFilters } from "~/utils/categoryListing"
import type { ProductListingResponse } from "~~/shared/product-listing"

import { LISTING_PAGE_SIZE } from "~/composables/shared/useListingUrlState"
import { buildFilterChips } from "~/utils/categoryListing"
import { DEFAULT_CURENCY } from "~/utils/consts"

type UseListingResultsOptions<Product> = {
    data: Readonly<Ref<ProductListingResponse<Product> | null | undefined>>
    error: Readonly<Ref<unknown>>
    status: Readonly<Ref<AsyncDataRequestStatus>>
    // Whether the page has what its request needs: a region, and a category or a long enough search term.
    canLoad: Readonly<Ref<boolean>>
    filters: Readonly<Ref<CategoryListingFilters>>
    offset: Readonly<Ref<number>>
    // Shown when the listing request fails.
    loadErrorMessage: string
}

const EMPTY_FACETS: ListingFacets = { categories: [], collections: [], types: [], tags: [] }

// What the category and search pages show from a listing response: products, counts, facets,
// the price filter's span, the active filter chips and the error, if any.
export function useListingResults<Product>({ data, error, status, canLoad, filters, offset, loadErrorMessage }: UseListingResultsOptions<Product>) {
    const { t } = useNuxtApp().$i18n
    const { status: regionStatus } = storeToRefs(useRegionStore())

    const products = computed<Product[]>(() => data.value?.products ?? [])
    const totalCount = computed<number>(() => data.value?.count ?? 0)
    const facets = computed<ListingFacets>(() => data.value?.facets ?? EMPTY_FACETS)
    const totalPages = computed<number>(() => Math.max(1, Math.ceil(totalCount.value / LISTING_PAGE_SIZE)))
    // A page past the last one (an old or hand-edited ?page=). Only loaded results can tell: while they load, `data`
    // still holds the previous page's, which may have fewer pages.
    const isPageOutOfRange = computed<boolean>(
        () => status.value === "success" && canLoad.value && offset.value >= totalPages.value * LISTING_PAGE_SIZE
    )

    const regionUnavailable = computed<boolean>(() => regionStatus.value === "error")
    const errorMessage = computed<string | null>(() => {
        if (regionUnavailable.value) {
            return t("errors.region.description")
        }

        return error.value ? loadErrorMessage : null
    })

    const currencyCode = computed<string>(() => data.value?.priceRange.currencyCode?.toUpperCase() || DEFAULT_CURENCY)
    // The price filter's span; none until the listing reports a range.
    const priceBounds = computed<CategoryPriceBounds | null>(() => {
        const min = data.value?.priceRange.min ?? null
        const max = data.value?.priceRange.max ?? null
        return min !== null && max !== null ? { min, max, currencyCode: currencyCode.value } : null
    })

    // One chip per applied filter, so the chips double as the count.
    const activeFilterChips = computed<ActiveCategoryFilterChip[]>(() => buildFilterChips(filters.value, facets.value, currencyCode.value, t))
    const activeFilterCount = computed<number>(() => activeFilterChips.value.length)

    const countLabel = computed<string>(() => t("listing.productCount", totalCount.value))
    const paginationLabel = computed<string>(() => {
        const first = Math.min(offset.value + 1, totalCount.value)
        const last = Math.min(offset.value + LISTING_PAGE_SIZE, totalCount.value)
        return t("listing.showing", { first, last, total: totalCount.value })
    })

    return {
        products,
        totalCount,
        facets,
        totalPages,
        isPageOutOfRange,
        regionUnavailable,
        errorMessage,
        priceBounds,
        activeFilterChips,
        activeFilterCount,
        countLabel,
        paginationLabel
    }
}
