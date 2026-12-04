import type { CartDTO as MedusaCart } from "@medusajs/types"

interface CartResponseInterface {
    cart: MedusaCart
    success?: boolean
    error?: string
    recovered?: boolean
    recoveryMessage?: string
}

export const useCartStore = defineStore("cart", () => {
    const cart = ref<MedusaCart>()
    const openCartDrawer = ref<boolean>(false)
    const recoveryMessage = ref<string | null>(null)

    const isUpdatingCart = ref<boolean>(false)

    let mutationChain: Promise<void> = Promise.resolve()
    let activeMutations = 0

    const queueCartMutation = (fn: () => Promise<void>): Promise<void> => {
        const run = async () => {
            activeMutations++
            isUpdatingCart.value = true
            try {
                await fn()
            } finally {
                activeMutations--
                if (activeMutations === 0) {
                    isUpdatingCart.value = false
                }
            }
        }

        mutationChain = mutationChain.then(run, run)
        return mutationChain
    }

    const loadCart = async () => {
        const regionStore = useRegionStore()
        if (regionStore.status !== "ready" || !regionStore.regionStoreId) {
            return
        }

        try {
            const query = new URLSearchParams({ region_id: regionStore.regionStoreId })
            const res = await fetch(`/api/cart/cart?${query.toString()}`, {
                method: "GET",
                headers: {
                    "Content-Type": "application/json"
                }
            })

            const response: CartResponseInterface = await res.json()
            if (response.cart) {
                cart.value = response.cart
            }
        } catch (error) {
            console.error("Error loading cart:", error)
        }
    }

    const clearRecoveryMessage = () => {
        recoveryMessage.value = null
    }

    const updateLineItem = (
        selectedVariant: {
            inventory_quantity?: number | null
            manage_inventory?: boolean
            allow_backorder?: boolean
            id: string | null
        },
        quantityToAdd = 1,
        updateItem = false
    ): Promise<void> => queueCartMutation(async () => {
            if (!cart.value || !cart.value.items) {
                throw new Error("Cart is not ready yet. Please try again.")
            }

            if (!selectedVariant.id) {
                throw new Error("This product option is unavailable.")
            }

            if (!updateItem && selectedVariant.manage_inventory !== false && !selectedVariant.allow_backorder &&
                typeof selectedVariant.inventory_quantity === "number" && selectedVariant.inventory_quantity <= 0) {
                throw new Error("This product option is currently out of stock.")
            }

            try {
                const existingItem = cart.value.items.find((item) => item.variant_id === selectedVariant.id && !item.id.startsWith("temp-"))

                if (existingItem) {
                    const newQuantity = Number(!updateItem ? existingItem.quantity : 0) + quantityToAdd

                    const response = await $fetch<CartResponseInterface>(`/api/cart/line-items/${cart.value.id}/${existingItem.id}`, {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: {
                            variant_id: selectedVariant.id,
                            quantity: newQuantity
                        }
                    })

                    if (response && response.success) {
                        clearRecoveryMessage()
                        cart.value = response.cart
                        if (!updateItem) {
                            openCartDrawer.value = true
                        }
                    } else {
                        throw new Error(response?.error || "Could not update the cart. Please try again.")
                    }
                } else {
                    const response = await $fetch<CartResponseInterface>("/api/cart/line-items", {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: {
                            cartId: cart.value.id,
                            variant_id: selectedVariant.id,
                            quantity: quantityToAdd
                        }
                    })

                    if (response && response.success) {
                        clearRecoveryMessage()
                        cart.value = response.cart
                        if (!updateItem) {
                            openCartDrawer.value = true
                        }
                    } else {
                        throw new Error(response?.error || "Could not update the cart. Please try again.")
                    }
                }
            } catch (error) {
                console.error("Failed to update line item:", error)
                throw error
            }
        })

    const removeLineItem = (lineItemId: string): Promise<void> => {
        if (!cart.value?.id) {return Promise.resolve()}

        return queueCartMutation(async () => {
            try {
                const response = await $fetch<CartResponseInterface>(`/api/cart/line-items/delete/${cart.value!.id}/${lineItemId}`, {
                    method: "DELETE",
                    headers: { "Content-Type": "application/json" }
                })

                if (response?.success) {
                    recoveryMessage.value = response.recovered ? (response.recoveryMessage ?? null) : null
                    cart.value = response.cart.parent ?? response.cart
                }
            } catch (err) {
                console.error("Failed to remove item:", err)
            }
        })
    }

    const itemCount = computed<number>(() => cart.value?.items?.reduce((total, item) => total + Number(item.quantity), 0) || 0)

    return {
        updateLineItem,
        removeLineItem,
        itemCount,
        cart,
        recoveryMessage,
        clearRecoveryMessage,
        loadCart,
        openCartDrawer,
        isUpdatingCart
    }
})
