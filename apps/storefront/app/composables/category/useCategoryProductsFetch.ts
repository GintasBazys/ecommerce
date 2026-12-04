import { getCurrentScope, onScopeDispose, shallowRef } from "vue"

import type { ProductCategoryDTO } from "@medusajs/types"
import type { Ref } from "vue"
import type { CategoryListingFilterState } from "~/composables/category/useCategoryListingFilters"
import type { CategoryPriceRange, CategoryProductsFacets, CategoryProductsResponse } from "~/types/category-listing"

import { createEmptyPriceRange } from "~/composables/category/useCategoryListingFilters"
import { getErrorMessages } from "~/utils/messages"

export type CategoryListingFetchSource = "initial" | "sort" | "filters" | "pagination"

type UseCategoryProductsFetchOptions = {
    category: Ref<ProductCategoryDTO | null>
    isAllProductsPage: Readonly<Ref<boolean>>
    regionStoreId: Ref<string | null | undefined>
    selectedCountryCode: Ref<string | null | undefined>
    currentPage: Readonly<Ref<number>>
    totalCount: Ref<number>
    limit: number
    filters: CategoryListingFilterState
    facets: Ref<CategoryProductsFacets>
    priceRange: Ref<CategoryPriceRange>
    syncRouteToPage: (_page: number) => Promise<void>
}

export function useCategoryProductsFetch({
    category,
    isAllProductsPage,
    regionStoreId,
    selectedCountryCode,
    currentPage,
    totalCount,
    limit,
    filters,
    facets,
    priceRange,
    syncRouteToPage
}: UseCategoryProductsFetchOptions) {
    const products = shallowRef<CategoryProductsResponse["products"]>([])
    const loadingRef = ref<boolean>(false)
    const requestErrorRef = ref<string | null>(null)
    const sortLoading = ref<boolean>(false)
    const filterLoading = ref<boolean>(false)
    const { status: regionStatus } = storeToRefs(useRegionStore())
    const { currentLocale } = storeToRefs(useLocaleStore())
    let activeRead: AbortController | undefined

    if (getCurrentScope()) {
        onScopeDispose(() => activeRead?.abort())
    }

    const regionUnavailable = computed<boolean>(() => regionStatus.value === "error")
    const errorRef = computed<string | null>(() =>
        regionUnavailable.value ? getErrorMessages(currentLocale.value).region.description : requestErrorRef.value
    )
    const gridIsInitialLoading = computed<boolean>(
        () => products.value.length === 0 && (loadingRef.value || regionStatus.value === "idle" || regionStatus.value === "loading")
    )

    function resetProductState(): void {
        activeRead?.abort()
        activeRead = undefined
        loadingRef.value = false
        sortLoading.value = false
        filterLoading.value = false
        requestErrorRef.value = null
        products.value = []
        totalCount.value = 0
    }

    function buildProductQuery(page = currentPage.value) {
        return {
            category_id: isAllProductsPage.value ? undefined : category.value?.id,
            region_id: regionStoreId.value,
            country_code: selectedCountryCode.value,
            limit,
            offset: (page - 1) * limit,
            order: filters.sortOption.value,
            child_category_ids: filters.selectedChildCategoryIds.value.join(",") || undefined,
            collection_ids: filters.selectedCollectionIds.value.join(",") || undefined,
            type_ids: filters.selectedTypeIds.value.join(",") || undefined,
            tag_ids: filters.selectedTagIds.value.join(",") || undefined,
            in_stock_only: filters.inStockOnly.value ? "true" : undefined,
            min_price: filters.selectedMinPrice.value ?? undefined,
            max_price: filters.selectedMaxPrice.value ?? undefined
        }
    }

    async function fetchProducts(source: CategoryListingFetchSource = "initial", page = currentPage.value): Promise<void> {
        if (regionStatus.value !== "ready" || !regionStoreId.value || !selectedCountryCode.value || (!isAllProductsPage.value && !category.value?.id)) {
            return
        }

        activeRead?.abort()
        const controller = new AbortController()
        activeRead = controller
        loadingRef.value = true
        requestErrorRef.value = null
        sortLoading.value = source === "sort"
        filterLoading.value = source === "filters"

        try {
            const response = await $fetch<CategoryProductsResponse>("/api/products/category-products", {
                query: buildProductQuery(page),
                signal: controller.signal
            })

            if (controller.signal.aborted) {
                return
            }

            const newProducts = Array.isArray(response?.products) ? response.products : []
            const nextTotalPages = Math.max(1, Math.ceil(response.count / limit))

            if (page > nextTotalPages) {
                await syncRouteToPage(nextTotalPages)
                if (!controller.signal.aborted) {
                    await fetchProducts(source, nextTotalPages)
                }
                return
            }

            products.value = newProducts
            totalCount.value = response.count
            facets.value = response.facets
            priceRange.value = response.priceRange ?? createEmptyPriceRange()
        } catch (error) {
            if (!controller.signal.aborted) {
                console.error("Error fetching category products", error)
                requestErrorRef.value = "We could not load products right now. Please try again."
            }
        } finally {
            if (activeRead === controller) {
                activeRead = undefined
                loadingRef.value = false
                sortLoading.value = false
                filterLoading.value = false
            }
        }
    }

    return {
        products,
        totalCount,
        loadingRef,
        errorRef,
        regionUnavailable,
        sortLoading,
        filterLoading,
        gridIsInitialLoading,
        resetProductState,
        fetchProducts
    }
}
