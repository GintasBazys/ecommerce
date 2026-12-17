import type { CartLineItemDTO } from "@medusajs/types"
import type { DebouncedFunction } from "~/utils/debounce"

import { usePostHog } from "~/composables/analytics/usePostHog"
import { useCartQuantityDrafts } from "~/composables/cart/useCartQuantityDrafts"
import { useApiErrorMessage } from "~/composables/shared/useApiErrorMessage"
import { DEFAULT_CURENCY } from "~/utils/consts"
import { debounce } from "~/utils/debounce"

// Quantity changes settle for this long before they are saved, so a few quick clicks make one request.
const SAVE_DELAY_MS = 450

// Line editing shared by the cart page and the cart drawer: quantity changes are kept as drafts, saved
// automatically per line after a short pause, and rolled back with a message when the store rejects them.
export function useCartLineEditing() {
    const cartStore = useCartStore()
    const { cart } = storeToRefs(cartStore)
    const { t } = useNuxtApp().$i18n
    const { apiErrorMessage } = useApiErrorMessage()
    const { quantities, isDirty, isSaving, isItemSaving, startSaving, finishSaving } = useCartQuantityDrafts(cart)
    const posthog = usePostHog()

    const actionError = shallowRef<string | null>(null)
    const scheduledSaves = new Map<string, DebouncedFunction<[]>>()

    const items = computed<CartLineItemDTO[]>(() => cart.value?.items ?? [])
    const currencyCode = computed<string>(() => cart.value?.currency_code ?? DEFAULT_CURENCY)
    // Counts the quantities shown, including changes that are still being saved.
    const itemCount = computed<number>(() => items.value.reduce((total, item) => total + getQuantity(item), 0))
    // Drafts that are waiting to be saved or are being saved: totals and checkout wait for them.
    const hasPendingChanges = computed<boolean>(() => isDirty.value || isSaving.value)

    function findItem(itemId: string): CartLineItemDTO | undefined {
        return items.value.find((item) => item.id === itemId)
    }

    function getQuantity(item: CartLineItemDTO): number {
        return quantities[item.id] ?? Number(item.quantity)
    }

    // The line's draft quantity when it still has to be saved, otherwise null.
    function unsavedQuantity(itemId: string): number | null {
        const item = findItem(itemId)
        const draft = quantities[itemId]

        return item && draft !== undefined && draft >= 1 && draft !== Number(item.quantity) ? draft : null
    }

    async function saveQuantity(itemId: string): Promise<void> {
        const desired = unsavedQuantity(itemId)
        if (desired === null) {
            return
        }

        startSaving(itemId, desired)

        try {
            await cartStore.setLineItemQuantity(itemId, desired)
        } catch (error) {
            console.error("Failed to update count:", error)
            const saved = findItem(itemId)
            actionError.value = apiErrorMessage(
                error,
                saved?.product_title ? t("cart.quantityFailed", { title: saved.product_title }) : t("cart.quantityFailedItem")
            )

            // Roll the draft back unless it was changed again while this save was running.
            if (saved && quantities[itemId] === desired) {
                quantities[itemId] = Number(saved.quantity)
            }
        } finally {
            finishSaving(itemId)
        }

        // A change made during the save is saved next.
        if (unsavedQuantity(itemId) !== null) {
            scheduleSave(itemId)
        }
    }

    function scheduleSave(itemId: string): void {
        let save = scheduledSaves.get(itemId)

        if (!save) {
            save = debounce(() => saveQuantity(itemId), SAVE_DELAY_MS)
            scheduledSaves.set(itemId, save)
        }

        save()
    }

    function setQuantity(item: CartLineItemDTO, quantity: number): void {
        if (!Number.isFinite(quantity) || quantity < 1) {
            return
        }

        actionError.value = null
        quantities[item.id] = quantity

        if (!isItemSaving(item.id)) {
            scheduleSave(item.id)
        }
    }

    async function removeItem(itemId: string): Promise<void> {
        if (!cart.value?.id) {
            return
        }

        const item = findItem(itemId)
        scheduledSaves.get(itemId)?.cancel()
        actionError.value = null

        try {
            await cartStore.removeLineItem(itemId)
            posthog?.capture("cart_item_removed", {
                product_id: item?.product_id,
                product_name: item?.product_title,
                variant_id: item?.variant_id,
                variant_name: item?.variant_title,
                quantity: item?.quantity
            })
        } catch (error) {
            console.error("Failed to remove item:", error)
            actionError.value = apiErrorMessage(error, t("cart.removeFailed"))
        }
    }

    function clearActionError(): void {
        actionError.value = null
    }

    // Leaving the page does not drop a change that was still waiting for its pause: it is saved right away.
    onBeforeUnmount(() => {
        scheduledSaves.forEach((save, itemId) => {
            save.cancel()
            void saveQuantity(itemId)
        })
        scheduledSaves.clear()
    })

    return {
        cart,
        items,
        currencyCode,
        itemCount,
        actionError,
        hasPendingChanges,
        getQuantity,
        isItemSaving,
        setQuantity,
        removeItem,
        clearActionError
    }
}
