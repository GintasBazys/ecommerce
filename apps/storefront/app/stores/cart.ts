import type { CartDTO as MedusaCart } from "@medusajs/types"

import { CustomerFacingError } from "~/composables/shared/useApiErrorMessage"
import { useMedusaLocale } from "~/composables/shared/useMedusaLocale"

interface CartResponseInterface {
    cart: MedusaCart
    recovered?: boolean
    recoveryMessage?: string
}

export const useCartStore = defineStore("cart", () => {
    // Every cart request carries the locale: the server keeps the cart's own locale in step, and Medusa
    // translates the items into it.
    const locale = useMedusaLocale()
    const { t } = useNuxtApp().$i18n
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

    // The newest cart load still running, so adding to the cart can wait for it instead of failing.
    let pendingLoad: Promise<void> | null = null

    const loadCart = (): Promise<void> => {
        const load = fetchCart()
        pendingLoad = load
        void load.finally(() => {
            if (pendingLoad === load) {
                pendingLoad = null
            }
        })

        return load
    }

    const fetchCart = async () => {
        const regionStore = useRegionStore()
        if (regionStore.status !== "ready" || !regionStore.regionStoreId) {
            return
        }

        try {
            const query = new URLSearchParams({ region_id: regionStore.regionStoreId, ...(locale ? { locale } : {}) })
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

    const requireCart = (): { id: string, items: NonNullable<MedusaCart["items"]> } => {
        const currentCart = cart.value
        if (!currentCart?.items) {
            throw new CustomerFacingError(t("cart.notReady"))
        }

        return { id: currentCart.id, items: currentCart.items }
    }

    const postLineItem = async (url: string, body: Record<string, unknown>, signal?: AbortSignal): Promise<void> => {
        const response = await $fetch<CartResponseInterface>(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            query: { locale },
            body,
            signal
        })

        clearRecoveryMessage()
        cart.value = response.cart
    }

    // Adds `quantity` of the variant, on its existing line when there is one. An aborted `signal` drops the
    // request if its turn in the queue has not come yet; once sent, the server may still apply it, so the cart
    // is reloaded to stay truthful.
    const addLineItem = (
        selectedVariant: {
            inventory_quantity?: number | null
            manage_inventory?: boolean
            allow_backorder?: boolean
            id: string | null
        },
        quantity = 1,
        { signal }: { signal?: AbortSignal } = {}
    ): Promise<void> => queueCartMutation(async () => {
            signal?.throwIfAborted()
            // On a first visit the cart loads just after the page does, so a quick first click waits for it.
            if (!cart.value?.items) {
                await (pendingLoad ?? loadCart())
                signal?.throwIfAborted()
            }
            const currentCart = requireCart()

            if (!selectedVariant.id) {
                throw new CustomerFacingError(t("cart.optionUnavailable"))
            }

            if (selectedVariant.manage_inventory !== false && !selectedVariant.allow_backorder &&
                typeof selectedVariant.inventory_quantity === "number" && selectedVariant.inventory_quantity <= 0) {
                throw new CustomerFacingError(t("cart.optionOutOfStock"))
            }

            const existingItem = currentCart.items.find((item) => item.variant_id === selectedVariant.id && !item.id.startsWith("temp-"))

            try {
                await (existingItem
                    ? postLineItem(
                        `/api/cart/line-items/${currentCart.id}/${existingItem.id}`,
                        { variant_id: selectedVariant.id, quantity: Number(existingItem.quantity) + quantity },
                        signal
                    )
                    : postLineItem("/api/cart/line-items", { cartId: currentCart.id, variant_id: selectedVariant.id, quantity }, signal))
            } catch (error) {
                if (signal?.aborted) {
                    await loadCart()
                } else {
                    console.error("Failed to update line item:", error)
                }
                throw error
            }
        })

    // Sets a line's quantity. Stock is not checked here: the line is already in the cart and the server decides.
    // The caller reports failures to the shopper.
    const setLineItemQuantity = (lineItemId: string, quantity: number): Promise<void> => queueCartMutation(async () => {
        await postLineItem(`/api/cart/line-items/${requireCart().id}/${lineItemId}`, { quantity })
    })

    // The caller shows a failure to the shopper, so it is thrown rather than swallowed here.
    const removeLineItem = (lineItemId: string): Promise<void> => queueCartMutation(async () => {
        const cartId = cart.value?.id
        if (!cartId) {
            return
        }

        const response = await $fetch<CartResponseInterface>(`/api/cart/line-items/delete/${cartId}/${lineItemId}`, {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            query: { locale }
        })

        // The server sends a message key (server/utils/cart.ts recoverPoisonedCart).
        recoveryMessage.value = response.recovered && response.recoveryMessage ? t(response.recoveryMessage) : null
        cart.value = response.cart.parent ?? response.cart
    })

    const itemCount = computed<number>(() => cart.value?.items?.reduce((total, item) => total + Number(item.quantity), 0) || 0)

    return {
        addLineItem,
        setLineItemQuantity,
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
