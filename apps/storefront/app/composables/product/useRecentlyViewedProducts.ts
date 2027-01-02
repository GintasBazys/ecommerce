import type { ProductDTO } from "@medusajs/types"
import type { ComputedRef, Ref } from "vue"
import type { ProductListResponse } from "~/types/product"
import type { ProductCardProduct } from "~~/shared/product-card"


const RECENTLY_VIEWED_PRODUCTS_KEY = "recently-viewed-products"
const MAX_STORED_IDS = 8

// Browsers that visited before ids were stored still hold handles; those drop out here.
function isProductId(value: unknown): value is string {
    return typeof value === "string" && value.startsWith("prod_")
}

function readStoredIds(): string[] {
    if (!import.meta.client) {
        return []
    }

    try {
        const storedValue = window.localStorage.getItem(RECENTLY_VIEWED_PRODUCTS_KEY)
        const parsedValue: unknown = storedValue ? JSON.parse(storedValue) : []

        if (!Array.isArray(parsedValue)) {
            return []
        }

        return parsedValue.filter(isProductId).slice(0, MAX_STORED_IDS)
    } catch (error) {
        console.error("Recently viewed products could not be read", error)
        return []
    }
}

function writeStoredIds(ids: string[]): void {
    if (!import.meta.client) {
        return
    }

    try {
        window.localStorage.setItem(RECENTLY_VIEWED_PRODUCTS_KEY, JSON.stringify(ids.slice(0, MAX_STORED_IDS)))
    } catch (error) {
        console.error("Recently viewed products could not be saved", error)
    }
}

function rememberId(id: string): void {
    const ids = readStoredIds()
    writeStoredIds([id, ...ids.filter((item) => item !== id)])
}

export function useRecentlyViewedProducts(options: {
    product: ComputedRef<ProductDTO | null>
    regionStoreId: Ref<string | null | undefined>
    selectedCountryCode: Ref<string | null | undefined>
}) {
    const { $api } = useNuxtApp()
    const products = ref<ProductCardProduct[]>([])
    const pending = ref<boolean>(false)
    const error = ref<unknown | null>(null)
    let requestId = 0

    async function fetchProductsByIds(ids: string[]): Promise<ProductCardProduct[]> {
        const response = await $api<ProductListResponse>("/api/products/products", {
            query: {
                ids: ids.join(","),
                region_id: options.regionStoreId.value,
                country_code: options.selectedCountryCode.value
            }
        })

        return response.products ?? []
    }

    async function refreshRecentlyViewedProducts(): Promise<void> {
        const currentRequestId = ++requestId
        const currentId = options.product.value?.id

        if (!import.meta.client || !currentId || !options.regionStoreId.value || !options.selectedCountryCode.value) {
            products.value = []
            pending.value = false
            return
        }

        const ids = readStoredIds().filter((id) => id !== currentId)

        if (!ids.length) {
            products.value = []
            pending.value = false
            error.value = null
            return
        }

        pending.value = true
        error.value = null

        try {
            const fetchedProducts = await fetchProductsByIds(ids)

            if (currentRequestId === requestId) {
                products.value = fetchedProducts.filter((product) => Boolean(product.id))
            }
        } catch (fetchError) {
            if (currentRequestId === requestId) {
                error.value = fetchError
                products.value = []
            }
        } finally {
            if (currentRequestId === requestId) {
                pending.value = false
            }
        }
    }

    async function showAndRememberCurrentProduct(): Promise<void> {
        const currentId = options.product.value?.id

        await refreshRecentlyViewedProducts()

        if (currentId) {
            rememberId(currentId)
        }
    }

    watch(
        () => [options.product.value?.id, options.regionStoreId.value, options.selectedCountryCode.value],
        showAndRememberCurrentProduct
    )

    // localStorage is browser-only: load after mount so hydration matches the server, which renders no rail.
    onMounted(showAndRememberCurrentProduct)

    return {
        recentlyViewedProducts: products,
        recentlyViewedPending: pending,
        recentlyViewedError: error,
        refreshRecentlyViewedProducts
    }
}
