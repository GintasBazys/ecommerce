import type { CartDTO } from "@medusajs/types"
import type { Ref } from "vue"

export function useCartQuantityDrafts(cart: Ref<CartDTO | undefined>) {
    const quantities = reactive<Record<string, number>>({})
    const savedQuantities = reactive<Record<string, number>>({})
    // The quantity each line is currently being saved with; a line is saving while it has an entry.
    const savingQuantities = reactive<Record<string, number>>({})

    watch(cart, (currentCart) => {
        const items = currentCart?.items ?? []
        const ids = new Set(items.map((item) => item.id))

        for (const id of Object.keys(savedQuantities)) {
            if (!ids.has(id)) {
                Reflect.deleteProperty(savedQuantities, id)
                Reflect.deleteProperty(quantities, id)
                Reflect.deleteProperty(savingQuantities, id)
            }
        }

        for (const item of items) {
            const saved = Number(item.quantity)
            const editedWhileSaving = savingQuantities[item.id] !== undefined && quantities[item.id] !== savingQuantities[item.id]
            if (quantities[item.id] === undefined || (!editedWhileSaving && quantities[item.id] === savedQuantities[item.id])) {
                quantities[item.id] = saved
            }
            savedQuantities[item.id] = saved
        }
    }, { immediate: true, flush: "sync" })

    const isDirty = computed(() => Object.keys(quantities).some((id) => quantities[id] !== savedQuantities[id]))
    const isSaving = computed<boolean>(() => Object.keys(savingQuantities).length > 0)

    function isItemSaving(id: string): boolean {
        return savingQuantities[id] !== undefined
    }

    function startSaving(id: string, quantity: number): void {
        savingQuantities[id] = quantity
    }

    function finishSaving(id: string): void {
        Reflect.deleteProperty(savingQuantities, id)
    }

    return { quantities, isDirty, isSaving, isItemSaving, startSaving, finishSaving }
}
