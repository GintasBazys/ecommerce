import type { CartDTO } from "@medusajs/types"
import type { Ref } from "vue"

export function useCartQuantityDrafts(cart: Ref<CartDTO | undefined>) {
    const quantities = reactive<Record<string, number>>({})
    const savedQuantities = reactive<Record<string, number>>({})
    const pendingQuantities: Record<string, number> = {}

    watch(cart, (currentCart) => {
        const items = currentCart?.items ?? []
        const ids = new Set(items.map((item) => item.id))

        for (const id of Object.keys(savedQuantities)) {
            if (!ids.has(id)) {
                Reflect.deleteProperty(savedQuantities, id)
                Reflect.deleteProperty(quantities, id)
                Reflect.deleteProperty(pendingQuantities, id)
            }
        }

        for (const item of items) {
            const saved = Number(item.quantity)
            const editedWhileSaving = pendingQuantities[item.id] !== undefined && quantities[item.id] !== pendingQuantities[item.id]
            if (quantities[item.id] === undefined || (!editedWhileSaving && quantities[item.id] === savedQuantities[item.id])) {
                quantities[item.id] = saved
            }
            savedQuantities[item.id] = saved
        }
    }, { immediate: true, flush: "sync" })

    const isDirty = computed(() => Object.keys(quantities).some((id) => quantities[id] !== savedQuantities[id]))

    function startSaving(id: string, quantity: number): void {
        pendingQuantities[id] = quantity
    }

    function finishSaving(id: string): void {
        Reflect.deleteProperty(pendingQuantities, id)
    }

    return { quantities, isDirty, startSaving, finishSaving }
}
