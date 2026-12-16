import type { SearchResponse } from "@/types/interfaces"
import type { ProductDTO } from "@medusajs/types"

import { useMedusaLocale } from "~/composables/shared/useMedusaLocale"
import { ALL_PRODUCTS_URL_HANDLE, productPagePath } from "~/utils/consts"
import { debounce } from "~/utils/debounce"
import { ERROR_MESSAGES } from "~/utils/errorMessages"

export const MIN_SEARCH_LENGTH = 3
const MAX_SUGGESTIONS = 8

// Debounced product suggestions shared by the inline header search and the mobile search dialog.
export function useProductSearch() {
    const query = ref<string>("")
    const loading = ref<boolean>(false)
    const error = ref<string | null>(null)
    const results = ref<ProductDTO[]>([])
    const hasSearched = ref<boolean>(false)
    const { regionStoreId, selectedCountryCode, status: regionStatus } = storeToRefs(useRegionStore())
    const locale = useMedusaLocale()

    const normalizedQuery = computed<string>(() => query.value.trim())
    const canSearch = computed<boolean>(() => regionStatus.value === "ready" && Boolean(regionStoreId.value && selectedCountryCode.value))
    const canSubmit = computed<boolean>(() => normalizedQuery.value.length >= MIN_SEARCH_LENGTH && canSearch.value)
    // The full search results page for the current query.
    const resultsLocation = computed(() => ({ path: "/search", query: { q: normalizedQuery.value } }))

    const runSearch = debounce(async (value: string) => {
        if (value.length < MIN_SEARCH_LENGTH) {
            results.value = []
            hasSearched.value = false
            loading.value = false
            return
        }

        if (!canSearch.value) {
            results.value = []
            error.value = ERROR_MESSAGES.region.search
            hasSearched.value = true
            loading.value = false
            return
        }

        loading.value = true
        error.value = null

        const products = await $fetch<SearchResponse>("/api/search", {
            method: "POST",
            headers: {
                Accept: "application/json",
                "Content-Type": "application/json"
            },
            // Suggestions match the last word as a prefix ("coff" finds coffee) and skip the facets.
            query: {
                region_id: regionStoreId.value,
                country_code: selectedCountryCode.value,
                locale,
                limit: MAX_SUGGESTIONS,
                suggest: true
            },
            body: {
                q: value
            }
        }).then(
            (response) => response.products,
            () => null
        )

        // A newer query or a reset superseded this request while it was in flight; its own run owns the state.
        if (value !== normalizedQuery.value) {
            return
        }

        results.value = products ?? []
        error.value = products ? null : ERROR_MESSAGES.fatal.generic
        hasSearched.value = true
        loading.value = false
    }, 300)

    function search(): void {
        runSearch(normalizedQuery.value)
    }

    function reset(): void {
        runSearch.cancel()
        query.value = ""
        loading.value = false
        error.value = null
        hasSearched.value = false
        results.value = []
    }

    function getProductPath(handle?: string | null): string {
        return handle ? productPagePath(handle) : ALL_PRODUCTS_URL_HANDLE
    }

    function getProductMeta(product: ProductDTO): string {
        return product.collection?.title || product.type?.value || product.subtitle || "View product details"
    }

    function getProductImage(product: ProductDTO): string {
        return product.thumbnail || product.images?.[0]?.url || "/images/about/about-premium.jpg"
    }

    onBeforeUnmount(() => {
        runSearch.cancel()
    })

    return {
        query,
        normalizedQuery,
        loading,
        error,
        results,
        hasSearched,
        canSubmit,
        resultsLocation,
        search,
        reset,
        getProductPath,
        getProductMeta,
        getProductImage
    }
}
