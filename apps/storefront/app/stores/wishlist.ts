import type { WishlistItem, WishlistMutationResponse, WishlistResponse } from "~/types/wishlist"

import { getApiErrorStatus } from "~~/shared/api-errors"

export const useWishlistStore = defineStore("wishlist", () => {
    const { $api } = useNuxtApp()
    const items = ref<WishlistItem[]>([])
    // The last load failed, so no items does not mean that nothing is saved.
    const loadFailed = ref<boolean>(false)
    const mutatingProductIds = ref<Set<string>>(new Set())

    const itemCount = computed<number>(() => items.value.length)
    const productIds = computed<Set<string>>(() => new Set(items.value.map((item) => item.product_id)))

    function isProductSaved(productId: string | null | undefined): boolean {
        return Boolean(productId && productIds.value.has(productId))
    }

    function isProductMutating(productId: string | null | undefined): boolean {
        return Boolean(productId && mutatingProductIds.value.has(productId))
    }

    function setProductMutating(productId: string, value: boolean): void {
        const next = new Set(mutatingProductIds.value)

        if (value) {
            next.add(productId)
        } else {
            next.delete(productId)
        }

        mutatingProductIds.value = next
    }

    function findItemByProductId(productId: string): WishlistItem | undefined {
        return items.value.find((item) => item.product_id === productId)
    }

    async function loadWishlist(): Promise<void> {
        const customerStore = useCustomerStore()

        if (!customerStore.isAuthenticated) {
            clearWishlist()
            return
        }

        try {
            const response = await $api<WishlistResponse>("/api/wishlist", {
                credentials: "include"
            })

            items.value = response.wishlist.items ?? []
            loadFailed.value = false
        } catch (error: unknown) {
            if (getApiErrorStatus(error) === 401) {
                clearWishlist()
                return
            }

            // Keeps what an earlier load found.
            console.error("Failed to load wishlist", error)
            loadFailed.value = true
        }
    }

    async function addProduct(productId: string): Promise<void> {
        if (isProductSaved(productId) || isProductMutating(productId)) {
            return
        }

        setProductMutating(productId, true)

        try {
            const response = await $api<WishlistMutationResponse>("/api/wishlist", {
                method: "POST",
                credentials: "include",
                body: {
                    product_id: productId
                }
            })

            if (response.wishlist_item) {
                items.value = [response.wishlist_item, ...items.value]
            }
        } finally {
            setProductMutating(productId, false)
        }
    }

    async function removeItem(wishlistItemId: string): Promise<void> {
        const wishlistItem = items.value.find((item) => item.id === wishlistItemId)
        const productId = wishlistItem?.product_id

        if (productId) {
            setProductMutating(productId, true)
        }

        try {
            await $api<WishlistMutationResponse>(`/api/wishlist/${wishlistItemId}`, {
                method: "DELETE",
                credentials: "include"
            })

            items.value = items.value.filter((item) => item.id !== wishlistItemId)
        } finally {
            if (productId) {
                setProductMutating(productId, false)
            }
        }
    }

    async function toggleProduct(productId: string): Promise<"added" | "removed"> {
        const existingItem = findItemByProductId(productId)

        if (existingItem) {
            await removeItem(existingItem.id)
            return "removed"
        }

        await addProduct(productId)
        return "added"
    }

    function clearWishlist(): void {
        items.value = []
        loadFailed.value = false
        mutatingProductIds.value = new Set()
    }

    return {
        items,
        loadFailed,
        itemCount,
        productIds,
        isProductSaved,
        isProductMutating,
        loadWishlist,
        addProduct,
        removeItem,
        toggleProduct,
        clearWishlist
    }
})
