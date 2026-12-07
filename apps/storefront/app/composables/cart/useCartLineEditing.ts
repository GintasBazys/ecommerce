import type { CartLineItemDTO } from "@medusajs/types"
import type { PricedCartLineItem } from "~/types/checkout"
import type { DebouncedFunction } from "~/utils/debounce"

import { useCartQuantityDrafts } from "~/composables/cart/useCartQuantityDrafts"
import { debounce } from "~/utils/debounce"

// Quantity changes settle for this long before they are saved, so a few quick clicks make one request.
const SAVE_DELAY_MS = 450

// Line editing shared by the cart page and the cart drawer: quantity changes are kept as drafts, saved
// automatically per line after a short pause, and rolled back with a message when the store rejects them.
export function useCartLineEditing() {
    const cartStore = useCartStore()
    const { cart } = storeToRefs(cartStore)
    const { quantities, isDirty, startSaving, finishSaving } = useCartQuantityDrafts(cart)

    const savingIds = reactive(new Set<string>())
    const actionError = shallowRef<string | null>(null)
    const scheduledSaves = new Map<string, DebouncedFunction<[]>>()

    const isSaving = computed<boolean>(() => savingIds.size > 0)
    // Drafts that are waiting to be saved or are being saved: totals and checkout wait for them.
    const hasPendingChanges = computed<boolean>(() => isDirty.value || isSaving.value)

    function findItem(itemId: string): CartLineItemDTO | undefined {
        return cart.value?.items?.find((item) => item.id === itemId)
    }

    function getQuantity(item: CartLineItemDTO): number {
        return quantities[item.id] ?? Number(item.quantity)
    }

    async function saveQuantity(itemId: string): Promise<void> {
        const item = findItem(itemId)
        const desired = quantities[itemId]

        if (!item || desired === undefined || desired < 1 || desired === Number(item.quantity)) {
            return
        }

        savingIds.add(itemId)
        startSaving(itemId, desired)

        try {
            await cartStore.updateLineItem({ id: item.variant_id ?? null }, desired, true)
        } catch (error) {
            console.error("Failed to update count:", error)
            actionError.value = `Could not update the quantity for ${item.product_title || "an item"}. Please check availability and try again.`

            // Roll the draft back unless it was changed again while this save was running.
            const saved = findItem(itemId)
            if (saved && quantities[itemId] === desired) {
                quantities[itemId] = Number(saved.quantity)
            }
        } finally {
            finishSaving(itemId)
            savingIds.delete(itemId)
        }

        // A change made during the save is saved next.
        const latest = findItem(itemId)
        if (latest && quantities[itemId] !== undefined && quantities[itemId] !== Number(latest.quantity)) {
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

        if (!savingIds.has(item.id)) {
            scheduleSave(item.id)
        }
    }

    async function removeItem(itemId: string): Promise<boolean> {
        if (!cart.value?.id) {
            return false
        }

        scheduledSaves.get(itemId)?.cancel()
        actionError.value = null

        try {
            await cartStore.removeLineItem(itemId)
            return true
        } catch (error) {
            console.error("Failed to remove item:", error)
            actionError.value = "Could not remove this item. Please try again."
            return false
        }
    }

    // Line totals follow the draft quantity right away; the per-unit amounts come from the saved line.
    function getAmountWithTax(item: CartLineItemDTO): number {
        const pricedItem = item as PricedCartLineItem
        const savedQuantity = Math.max(Number(item.quantity) || 1, 1)
        const unitAmountWithTax = pricedItem.total != null ? Number(pricedItem.total) / savedQuantity : Number(pricedItem.unit_price ?? 0)

        return unitAmountWithTax * Math.max(getQuantity(item), 1)
    }

    function getAmountWithoutTax(item: CartLineItemDTO): number {
        const pricedItem = item as PricedCartLineItem
        const savedQuantity = Math.max(Number(item.quantity) || 1, 1)

        if (pricedItem.subtotal != null) {
            return (Number(pricedItem.subtotal) / savedQuantity) * Math.max(getQuantity(item), 1)
        }

        return getAmountWithTax(item) - (Number(pricedItem.tax_total ?? 0) / savedQuantity) * Math.max(getQuantity(item), 1)
    }

    function isItemSaving(itemId: string): boolean {
        return savingIds.has(itemId)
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
        actionError,
        isSaving,
        hasPendingChanges,
        getQuantity,
        isItemSaving,
        setQuantity,
        removeItem,
        getAmountWithTax,
        getAmountWithoutTax,
        clearActionError
    }
}
