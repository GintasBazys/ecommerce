<script setup lang="ts">
import type { SelectOption } from "~/types/forms"

import BaseSelect from "~/components/Shared/BaseSelect.vue"

// The bar above a product listing: a live result count on the left, a sort control on the right.
// The default slot adds controls before the sort, such as the mobile filters button.
defineProps<{
    statusText: string
    sortOptions: SelectOption[]
}>()

const sort = defineModel<string>("sort", { required: true })
</script>

<template>
    <div class="mb-4 flex flex-wrap items-center justify-between gap-3 border-y border-slate-200 py-3">
        <p class="text-sm font-semibold text-ink-secondary" aria-live="polite">{{ statusText }}</p>

        <div class="flex items-center gap-2">
            <slot />
            <label class="flex items-center gap-2 text-sm text-ink-muted">
                <span class="sr-only sm:not-sr-only">Sort by</span>
                <span class="w-44 sm:w-52">
                    <BaseSelect v-model="sort" :options="sortOptions" option-label-key="text" />
                </span>
            </label>
        </div>
    </div>
</template>
