import type { Ref } from "vue"
import type { ActiveCategoryFilterChip, CategoryPriceBounds, ListingFacets } from "~/types/category-listing"
import type { CategoryListingFilters } from "~/utils/categoryListing"
import type { ProductListingResponse } from "~~/shared/product-listing"

import { LISTING_PAGE_SIZE } from "~/composables/shared/useListingUrlState"
import { buildFilterChips } from "~/utils/categoryListing"
import { DEFAULT_CURENCY } from "~/utils/consts"
import { ERROR_MESSAGES } from "~/utils/errorMessages"

type UseListingResultsOptions<Product> = {
    data: Readonly<Ref<ProductListingResponse<Product> | null | undefined>>
    error: Readonly<Ref<unknown>>
    filters: Readonly<Ref<CategoryListingFilters>>
    offset: Readonly<Ref<number>>
    // Shown when the listing request fails.
    loadErrorMessage: string
}

const EMPTY_FACETS: ListingFacets = { categories: [], collections: [], types: [], tags: [] }

// What the category and search pages show from a listing response: products, counts, facets,
// the price filter's span, the active filter chips and the error, if any.
export function useListingResults<Product>({ data, error, filters, offset, loadErrorMessage }: UseListingResultsOptions<Product>) {
    const { status: regionStatus } = storeToRefs(useRegionStore())

    const products = computed<Product[]>(() => data.value?.products ?? [])
    const totalCount = computed<number>(() => data.value?.count ?? 0)
    const facets = computed<ListingFacets>(() => data.value?.facets ?? EMPTY_FACETS)
    const totalPages = computed<number>(() => Math.max(1, Math.ceil(totalCount.value / LISTING_PAGE_SIZE)))

    const regionUnavailable = computed<boolean>(() => regionStatus.value === "error")
    const errorMessage = computed<string | null>(() => {
        if (regionUnavailable.value) {
            return ERROR_MESSAGES.region.description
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
    const activeFilterChips = computed<ActiveCategoryFilterChip[]>(() => buildFilterChips(filters.value, facets.value, currencyCode.value))
    const activeFilterCount = computed<number>(() => activeFilterChips.value.length)

    const countLabel = computed<string>(() => `${totalCount.value} ${totalCount.value === 1 ? "product" : "products"}`)
    const paginationLabel = computed<string>(() => {
        const first = Math.min(offset.value + 1, totalCount.value)
        const last = Math.min(offset.value + LISTING_PAGE_SIZE, totalCount.value)
        return `Showing ${first}–${last} of ${totalCount.value} products`
    })

    return {
        products,
        totalCount,
        facets,
        totalPages,
        regionUnavailable,
        errorMessage,
        priceBounds,
        activeFilterChips,
        activeFilterCount,
        countLabel,
        paginationLabel
    }
}
