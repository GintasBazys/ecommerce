<script setup lang="ts">
import { getPaginationItems } from "~/utils/pagination"

// Button pagination for account lists that page in place (orders, addresses); these pages are not crawled,
// so unlike AppPagination it changes a page ref instead of linking.
const page = defineModel<number>({ required: true })
const { totalPages, label } = defineProps<{
    totalPages: number
    label: string
}>()

const items = computed(() => getPaginationItems(page.value, totalPages))
const buttonClass =
    "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border px-3 text-sm font-semibold transition focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none"

function goTo(nextPage: number): void {
    if (nextPage >= 1 && nextPage <= totalPages && nextPage !== page.value) {
        page.value = nextPage
    }
}
</script>

<template>
    <nav v-if="totalPages > 1" class="flex flex-wrap items-center justify-center gap-2" :aria-label="label">
        <button
            type="button"
            :class="[buttonClass, 'border-slate-300 bg-white text-slate-800 hover:border-amber-300']"
            :disabled="page <= 1"
            aria-label="Previous page"
            @click="goTo(page - 1)"
        >
            <span aria-hidden="true">←</span>
        </button>

        <template v-for="(item, index) in items" :key="`${item}-${index}`">
            <span v-if="item === 'gap'" class="px-1 text-slate-400" aria-hidden="true">…</span>
            <button
                v-else
                type="button"
                :class="[buttonClass, item === page ? 'border-slate-950 bg-slate-950 text-white' : 'border-slate-300 bg-white text-slate-800 hover:border-amber-300']"
                :aria-current="item === page ? 'page' : undefined"
                :aria-label="`Page ${item}`"
                @click="goTo(item)"
            >
                {{ item }}
            </button>
        </template>

        <button
            type="button"
            :class="[buttonClass, 'border-slate-300 bg-white text-slate-800 hover:border-amber-300']"
            :disabled="page >= totalPages"
            aria-label="Next page"
            @click="goTo(page + 1)"
        >
            <span aria-hidden="true">→</span>
        </button>
    </nav>
</template>
