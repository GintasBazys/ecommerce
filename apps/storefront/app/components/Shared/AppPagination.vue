<script setup lang="ts">
import { getPaginationItems } from "~/utils/pagination"

// Numbered pagination made of real links, so every page is crawlable.
const { currentPage, totalPages, pageHref, label = "Pagination" } = defineProps<{
    currentPage: number
    totalPages: number
    pageHref: (_page: number) => string
    label?: string
}>()

const items = computed(() => getPaginationItems(currentPage, totalPages))
const linkClass =
    "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border px-3 text-sm font-semibold transition focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-hidden"
</script>

<template>
    <nav v-if="totalPages > 1" class="flex flex-wrap items-center justify-center gap-2" :aria-label="label">
        <NuxtLink
            v-if="currentPage > 1"
            :to="pageHref(currentPage - 1)"
            rel="prev"
            :class="[linkClass, 'border-slate-300 bg-white text-slate-800 hover:border-amber-300 hover:text-amber-900']"
        >
            <span aria-hidden="true">←</span>
            <span class="ml-1">Previous</span>
        </NuxtLink>

        <template v-for="(item, index) in items" :key="`${item}-${index}`">
            <span v-if="item === 'gap'" class="px-1 text-slate-400" aria-hidden="true">…</span>
            <span
                v-else-if="item === currentPage"
                aria-current="page"
                :class="[linkClass, 'border-slate-950 bg-slate-950 text-white']"
            >
                {{ item }}
            </span>
            <NuxtLink
                v-else
                :to="pageHref(item)"
                :aria-label="`Page ${item}`"
                :class="[linkClass, 'border-slate-200 bg-white text-slate-700 hover:border-amber-300 hover:text-amber-900']"
            >
                {{ item }}
            </NuxtLink>
        </template>

        <NuxtLink
            v-if="currentPage < totalPages"
            :to="pageHref(currentPage + 1)"
            rel="next"
            :class="[linkClass, 'border-slate-300 bg-white text-slate-800 hover:border-amber-300 hover:text-amber-900']"
        >
            <span class="mr-1">Next</span>
            <span aria-hidden="true">→</span>
        </NuxtLink>
    </nav>
</template>
