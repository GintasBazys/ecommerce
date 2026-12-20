import type { CartDTO } from "@medusajs/types"
import type { NavigationCategory } from "~/types/navigation"
import type { ProductCardProduct } from "~~/shared/product-card"

import { LIMIT } from "@/utils/consts"

interface ProductResponse {
    products: ProductCardProduct[]
    count: number
    productLimit: number
    productOffset: number
}

type ProductFetchOptions = {
    limit?: number
    offset?: number
    view?: "default" | "card"
}

export interface CartResponse {
    success: boolean
    cart: CartDTO
}

export const useProductStore = defineStore("product", () => {
    const { $api } = useNuxtApp()
    const products = ref<ProductCardProduct[]>([])
    const limit = ref<number>(LIMIT)
    const offset = ref<number>(0)
    const totalCount = ref<number>(0)
    const bestSellers = ref<ProductCardProduct[]>([])

    const setProducts = (newProducts: ProductCardProduct[]) => {
        if (Array.isArray(newProducts)) {
            products.value = newProducts
        }
    }
    const setBestSellers = (newProducts: ProductCardProduct[]) => {
        bestSellers.value = newProducts
    }

    const setTotalCount = (count: number) => {
        totalCount.value = count
    }

    const categories = ref<NavigationCategory[]>([])

    const setCategories = (newCategories: NavigationCategory[]) => {
        if (Array.isArray(newCategories)) {
            categories.value = newCategories
        }
    }

    const fetchData = async (regionId?: string, countryCode?: string, options: ProductFetchOptions = {}) => {
        const regionStore = useRegionStore()
        if (regionStore.status !== "ready" || !regionId || !countryCode) {
            return
        }

        const requestLimit = options.limit ?? limit.value
        const requestOffset = options.offset ?? 0

        try {
            const response = await $api<ProductResponse>("/api/products/products", {
                query: {
                    limit: requestLimit,
                    offset: requestOffset,
                    ...(options.view ? { view: options.view } : {}),
                    ...(regionId ? { region_id: regionId } : {}),
                    ...(countryCode ? { country_code: countryCode } : {})
                }
            })
            if (response) {
                const { products: apiProducts, count, productLimit, productOffset } = response
                limit.value = productLimit
                offset.value = productOffset
                setProducts(apiProducts)
                setTotalCount(count)
            }
        } catch (error) {
            console.error("Failed to fetch data:", error)
        }
    }

    const fetchLinks = async () => {
        try {
            const categoriesResponse = await $api<NavigationCategory[]>("/api/categories/navigation", {
                credentials: "include",
            })
            setCategories(categoriesResponse)
        } catch (error) {
            console.error("Failed to fetch categories:", error)
        }
    }
    const fetchBestSellers = async (regionId?: string, countryCode?: string, options: Omit<ProductFetchOptions, "view"> = {}) => {
        const regionStore = useRegionStore()
        if (regionStore.status !== "ready" || !regionId || !countryCode) {
            return
        }

        const requestLimit = options.limit ?? limit.value
        const requestOffset = options.offset ?? 0

        try {
            const { products } = await $api<{ products: ProductCardProduct[] }>(`/api/categories/best-selling`, {
                query: {
                    limit: requestLimit,
                    offset: requestOffset,
                    ...(regionId ? { region_id: regionId } : {}),
                    ...(countryCode ? { country_code: countryCode } : {})
                }
            })
            setBestSellers(products)
        } catch (error) {
            console.error("Failed to fetch data:", error)
        }
    }

    return {
        products,
        bestSellers,
        categories,
        limit,
        offset,
        totalCount,
        fetchData,
        fetchLinks,
        fetchBestSellers
    }
})
