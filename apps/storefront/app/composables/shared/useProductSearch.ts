import type { SearchResponse } from "@/types/interfaces"
import type { ProductDTO } from "@medusajs/types"
import type { Ref } from "vue"

import { ALL_PRODUCTS_URL_HANDLE, PRODUCT_URL_HANDLE } from "~/utils/consts"
import { debounce } from "~/utils/debounce"

export const MIN_SEARCH_LENGTH = 3
const MAX_SUGGESTIONS = 8

type ProductSearchContext = {
    regionId: Ref<string>
    selectedCountryCode: Ref<string>
    regionReady: Ref<boolean>
}

// Debounced product suggestions shared by the inline header search and the mobile search dialog.
export function useProductSearch(context: ProductSearchContext) {
    const query = ref<string>("")
    const loading = ref<boolean>(false)
    const error = ref<string | null>(null)
    const results = ref<ProductDTO[]>([])
    const hasSearched = ref<boolean>(false)
    const { localizedPath } = useLocalizedPath()
    const { currentLocale } = storeToRefs(useLocaleStore())

    const normalizedQuery = computed<string>(() => query.value.trim())
    const canSearch = computed<boolean>(() => context.regionReady.value && Boolean(context.regionId.value && context.selectedCountryCode.value))
    const canSubmit = computed<boolean>(() => normalizedQuery.value.length >= MIN_SEARCH_LENGTH && canSearch.value)

    const runSearch = debounce(async (value: string) => {
        if (value.length < MIN_SEARCH_LENGTH) {
            results.value = []
            hasSearched.value = false
            loading.value = false
            return
        }

        if (!canSearch.value) {
            results.value = []
            error.value = getErrorMessages(currentLocale.value).region.search
            hasSearched.value = true
            loading.value = false
            return
        }

        loading.value = true
        error.value = null

        try {
            const response = await $fetch<SearchResponse>("/api/search", {
                method: "POST",
                headers: {
                    Accept: "application/json",
                    "Content-Type": "application/json"
                },
                query: {
                    region_id: context.regionId.value,
                    country_code: context.selectedCountryCode.value
                },
                body: {
                    q: value
                }
            })

            results.value = response.products.slice(0, MAX_SUGGESTIONS)
        } catch {
            results.value = []
            error.value = getErrorMessages(currentLocale.value).fatal.generic
        } finally {
            hasSearched.value = true
            loading.value = false
        }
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

    function getResultsPath(): string {
        return localizedPath("/search")
    }

    function getProductPath(handle?: string | null): string {
        return localizedPath(handle ? `${PRODUCT_URL_HANDLE}/${handle}` : ALL_PRODUCTS_URL_HANDLE)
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
        search,
        reset,
        getResultsPath,
        getProductPath,
        getProductMeta,
        getProductImage
    }
}
