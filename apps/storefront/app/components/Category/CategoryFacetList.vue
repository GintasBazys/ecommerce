<script setup lang="ts">
import type { FacetItem } from "~/types/category-listing"

// Checkbox list for one facet. Long lists show the first few options until expanded.
const VISIBLE_ITEMS = 6

const { items } = defineProps<{
    items: FacetItem[]
}>()

const selectedIds = defineModel<string[]>("selectedIds", { default: () => [] })

const showAll = ref<boolean>(false)
const visibleItems = computed<FacetItem[]>(() => {
    if (showAll.value || items.length <= VISIBLE_ITEMS) {
        return items
    }

    // Selected options stay visible even when the list is collapsed.
    return items.filter((item, index) => index < VISIBLE_ITEMS || selectedIds.value.includes(item.id))
})
const hiddenCount = computed<number>(() => items.length - visibleItems.value.length)

function toggleItem(itemId: string, checked: boolean): void {
    selectedIds.value = checked ? [...selectedIds.value, itemId] : selectedIds.value.filter((id) => id !== itemId)
}

function isChecked(event: Event): boolean {
    return event.target instanceof HTMLInputElement && event.target.checked
}
</script>

<template>
    <ul class="grid gap-0.5">
        <li v-for="item in visibleItems" :key="item.id">
            <label class="flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-1 text-sm text-ink-secondary hover:text-ink-primary">
                <input
                    :checked="selectedIds.includes(item.id)"
                    type="checkbox"
                    class="h-4.5 w-4.5 shrink-0 rounded border-slate-300 accent-slate-900"
                    @change="toggleItem(item.id, isChecked($event))"
                />
                <span class="min-w-0 flex-1 truncate">{{ item.label }}</span>
                <span class="text-xs text-ink-subtle">{{ item.count }}</span>
            </label>
        </li>
    </ul>
    <button
        v-if="hiddenCount > 0 || showAll"
        type="button"
        class="mt-1 min-h-10 px-1 text-sm font-semibold text-ink-secondary underline underline-offset-4 hover:text-ink-primary focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
        :aria-expanded="showAll"
        @click="showAll = !showAll"
    >
        {{ showAll ? $t("listing.showLess") : $t("listing.showAll", { count: items.length }) }}
    </button>
</template>
