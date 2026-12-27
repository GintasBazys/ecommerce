import type { CartDTO as MedusaCart } from "@medusajs/types"
import type { VariantAvailability } from "~~/shared/variant-availability"

import { CustomerFacingError } from "~/composables/shared/useApiErrorMessage"

interface CartResponseInterface {
    // Null when the change was made but the server could not read the cart back.
    cart: MedusaCart | null
    // Medusa could not change the cart, so the server put the items in a new one (server/utils/cart-items.ts).
    recovered?: boolean
}

export const useCartStore = defineStore("cart", () => {
    const { $api } = useNuxtApp()
    // Every cart request carries the page's language (`$api`, app/plugins/api.ts): the server keeps the cart's own
    // locale in step, and Medusa translates the items into it.
    const { t } = useNuxtApp().$i18n
    const regionStore = useRegionStore()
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
        if (regionStore.status !== "ready" || !regionStore.regionStoreId) {
            return
        }

        try {
            const response = await $api<CartResponseInterface>("/api/cart/cart", { query: { region_id: regionStore.regionStoreId } })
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

    const applyChangedCart = async (response: CartResponseInterface): Promise<void> => {
        recoveryMessage.value = response.recovered ? t("cart.rebuilt") : null

        if (response.cart) {
            cart.value = response.cart
        } else {
            await loadCart()
        }
    }

    const postLineItem = async (url: string, body: Record<string, unknown>, signal?: AbortSignal): Promise<void> => {
        const response = await $api<CartResponseInterface>(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body,
            signal
        })

        await applyChangedCart(response)
    }

    // Adds `quantity` of the variant, on its existing line when there is one. An aborted `signal` drops the
    // request if its turn in the queue has not come yet. Once sent, the server may have applied a request that
    // failed here, so the cart is reloaded to stay truthful and a second try does not add the item twice.
    const addLineItem = (
        selectedVariant: VariantAvailability,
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
                if (!signal?.aborted) {
                    console.error("Failed to update line item:", error)
                }
                await loadCart()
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

        const response = await $api<CartResponseInterface>(`/api/cart/line-items/delete/${cartId}/${lineItemId}`, {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
        })

        await applyChangedCart(response)
    })

    // Makes the cart the signed-in customer's: it takes their account, email and prices. A guest cart with an email already
    // has a customer_id, of the guest customer Medusa keeps for that email, so it is compared rather than only checked.
    const assignCustomer = async (customerId: string): Promise<void> => {
        if (!cart.value?.id || cart.value.customer_id === customerId) {
            return
        }

        const response = await $api<CartResponseInterface>("/api/account/assign-customer", {
            method: "POST",
            credentials: "include",
            body: { cartId: cart.value.id }
        })
        await applyChangedCart(response)
    }

    // For sign-in and page loads, which must not fail because of the cart (an item no longer sold, a brief Medusa error).
    // The guest cart stays as it is, and checkout links it before taking a payment.
    const tryAssignCustomer = async (customerId: string): Promise<void> => {
        try {
            await assignCustomer(customerId)
        } catch (error: unknown) {
            console.error("Could not assign the customer to the cart", error)
        }
    }

    const itemCount = computed<number>(() => cart.value?.items?.reduce((total, item) => total + Number(item.quantity), 0) || 0)

    return {
        addLineItem,
        setLineItemQuantity,
        removeLineItem,
        assignCustomer,
        tryAssignCustomer,
        itemCount,
        cart,
        recoveryMessage,
        clearRecoveryMessage,
        loadCart,
        openCartDrawer,
        isUpdatingCart
    }
})
