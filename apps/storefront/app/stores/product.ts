import type { CartDTO } from "@medusajs/types"
import type { NavigationCategory } from "~/types/navigation"
import type { ProductCardProduct } from "~~/shared/product-card"

import { LIMIT } from "@/utils/consts"

interface ProductResponse {
    products: ProductCardProduct[]
}

export interface CartResponse {
    success: boolean
    cart: CartDTO
}

export const useProductStore = defineStore("product", () => {
    const { $api } = useNuxtApp()
    const products = ref<ProductCardProduct[]>([])
    const bestSellers = ref<ProductCardProduct[]>([])

    const setProducts = (newProducts: ProductCardProduct[]) => {
        if (Array.isArray(newProducts)) {
            products.value = newProducts
        }
    }
    const setBestSellers = (newProducts: ProductCardProduct[]) => {
        bestSellers.value = newProducts
    }

    const categories = ref<NavigationCategory[]>([])

    const setCategories = (newCategories: NavigationCategory[]) => {
        if (Array.isArray(newCategories)) {
            categories.value = newCategories
        }
    }

    const fetchData = async () => {
        const { status, regionStoreId, selectedCountryCode } = useRegionStore()
        if (status !== "ready" || !regionStoreId || !selectedCountryCode) {
            return
        }

        try {
            const response = await $api<ProductResponse>("/api/products/products", {
                query: {
                    limit: LIMIT * 2,
                    region_id: regionStoreId,
                    country_code: selectedCountryCode
                }
            })
            setProducts(response.products)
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
    const fetchBestSellers = async () => {
        const { status, regionStoreId, selectedCountryCode } = useRegionStore()
        if (status !== "ready" || !regionStoreId || !selectedCountryCode) {
            return
        }

        try {
            const { products } = await $api<{ products: ProductCardProduct[] }>(`/api/categories/best-selling`, {
                query: {
                    region_id: regionStoreId,
                    country_code: selectedCountryCode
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
        fetchData,
        fetchLinks,
        fetchBestSellers
    }
})
