<script setup lang="ts">
import type { ActiveCategoryFilterChip } from "~/types/category-listing"

defineProps<{
    chips: ActiveCategoryFilterChip[]
}>()

const emit = defineEmits<{
    remove: [chip: ActiveCategoryFilterChip]
    clearAll: []
}>()
</script>

<template>
    <div v-if="chips.length" class="mb-4 flex flex-wrap items-center gap-2">
        <h2 class="sr-only">{{ $t("listing.activeFilters") }}</h2>
        <ul class="contents">
            <li v-for="chip in chips" :key="chip.id" class="min-w-0">
                <button
                    type="button"
                    class="inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-full border border-slate-300 bg-white pr-2.5 pl-3.5 text-sm font-medium text-slate-800 transition hover:border-slate-400 focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
                    :aria-label="$t('listing.removeFilter', { label: chip.label })"
                    @click="emit('remove', chip)"
                >
                    <span class="truncate">{{ chip.label }}</span>
                    <svg viewBox="0 0 20 20" fill="none" class="h-4 w-4 shrink-0 text-ink-subtle" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <path d="M6 6L14 14" stroke-linecap="round" />
                        <path d="M14 6L6 14" stroke-linecap="round" />
                    </svg>
                </button>
            </li>
        </ul>
        <button
            type="button"
            class="min-h-9 px-2 text-sm font-semibold text-ink-secondary underline underline-offset-4 hover:text-ink-primary focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
            @click="emit('clearAll')"
        >
            {{ $t("listing.clearAll") }}
        </button>
    </div>
</template>
