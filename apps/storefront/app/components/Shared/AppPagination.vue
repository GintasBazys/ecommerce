<script setup lang="ts">
import { getPaginationItems } from "~/utils/pagination"

// Numbered pagination. With `pageHref` every page is a real link, so listings stay crawlable;
// without it the controls are buttons that update `v-model:page`, for lists that page in place
// (account orders and addresses).
const page = defineModel<number>("page", { required: true })
const { totalPages, pageHref = undefined, label = "Pagination" } = defineProps<{
    totalPages: number
    pageHref?: (_page: number) => string
    label?: string
}>()

const items = computed(() => getPaginationItems(page.value, totalPages))
const hasPrevious = computed(() => page.value > 1)
const hasNext = computed(() => page.value < totalPages)

const ITEM_CLASS =
    "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border px-3 text-sm font-semibold transition focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none"
const STEP_CLASS = `${ITEM_CLASS} border-slate-300 bg-white text-slate-800 hover:border-accent-300 hover:text-accent-900`
const PAGE_CLASS = `${ITEM_CLASS} border-slate-200 bg-white text-ink-secondary hover:border-accent-300 hover:text-accent-900`
const CURRENT_CLASS = `${ITEM_CLASS} border-brand bg-brand text-white`

function goTo(nextPage: number): void {
    if (nextPage >= 1 && nextPage <= totalPages && nextPage !== page.value) {
        page.value = nextPage
    }
}
</script>

<template>
    <nav v-if="totalPages > 1" class="flex flex-wrap items-center justify-center gap-2" :aria-label="label">
        <template v-if="pageHref">
            <NuxtLink v-if="hasPrevious" :to="pageHref(page - 1)" rel="prev" :class="STEP_CLASS">
                <span aria-hidden="true">←</span>
                <span class="ml-1">Previous</span>
            </NuxtLink>
        </template>
        <button v-else type="button" :class="STEP_CLASS" :disabled="!hasPrevious" aria-label="Previous page" @click="goTo(page - 1)">
            <span aria-hidden="true">←</span>
        </button>

        <template v-for="(item, index) in items" :key="`${item}-${index}`">
            <span v-if="item === 'gap'" class="px-1 text-slate-400" aria-hidden="true">…</span>
            <span v-else-if="item === page && pageHref" aria-current="page" :class="CURRENT_CLASS">{{ item }}</span>
            <NuxtLink v-else-if="pageHref" :to="pageHref(item)" :aria-label="`Page ${item}`" :class="PAGE_CLASS">{{ item }}</NuxtLink>
            <button
                v-else
                type="button"
                :class="item === page ? CURRENT_CLASS : PAGE_CLASS"
                :aria-current="item === page ? 'page' : undefined"
                :aria-label="`Page ${item}`"
                @click="goTo(item)"
            >
                {{ item }}
            </button>
        </template>

        <template v-if="pageHref">
            <NuxtLink v-if="hasNext" :to="pageHref(page + 1)" rel="next" :class="STEP_CLASS">
                <span class="mr-1">Next</span>
                <span aria-hidden="true">→</span>
            </NuxtLink>
        </template>
        <button v-else type="button" :class="STEP_CLASS" :disabled="!hasNext" aria-label="Next page" @click="goTo(page + 1)">
            <span aria-hidden="true">→</span>
        </button>
    </nav>
</template>
