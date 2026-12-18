export const createNewCart = async (cartStore: { $patch: (arg0: { cart: CartResponse | null }) => void }) => {
    const regionStore = useRegionStore()
    const { $api } = useNuxtApp()
    if (regionStore.status !== "ready" || !regionStore.regionStoreId) {
        return null
    }

    try {
        cartStore.$patch({ cart: null })
        const { cart } = await $api<{ cart: CartResponse }>("/api/cart/cart", {
            method: "POST",
            credentials: "include",
            query: { region_id: regionStore.regionStoreId, force_new: "1" }
        })
        cartStore.$patch({ cart })

        return cart
    } catch (error) {
        console.error("Error initializing new cart:", error)
        return null
    }
}
