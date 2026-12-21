<script setup lang="ts">
import type { ProductCardProduct } from "~~/shared/product-card"

// A dense product card grid. While the first results load it shows placeholder cards in the same layout;
// while later results load it keeps the current cards, dimmed.
const { products, loading, columns } = defineProps<{
    products: ProductCardProduct[]
    loading: boolean
    // 4 beside a filter sidebar, 5 at full width.
    columns: 4 | 5
}>()

const SKELETON_ROWS = 2

const gridClass = computed<string>(() =>
    columns === 5
        ? "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5"
        : "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4"
)
</script>

<template>
    <ul v-if="loading && !products.length" :class="gridClass" aria-hidden="true">
        <li v-for="n in columns * SKELETON_ROWS" :key="n" class="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div class="aspect-square animate-pulse bg-slate-100"></div>
            <div class="grid gap-2 p-3">
                <div class="h-5 w-1/3 animate-pulse rounded bg-slate-100"></div>
                <div class="h-4 w-4/5 animate-pulse rounded bg-slate-100"></div>
                <div class="h-3 w-full animate-pulse rounded bg-slate-100"></div>
                <div class="mt-2 h-10 animate-pulse rounded-full bg-slate-100"></div>
            </div>
        </li>
    </ul>

    <ul v-else :class="[gridClass, 'transition-opacity', loading ? 'opacity-60' : '']" :aria-busy="loading" role="list">
        <li v-for="product in products" :key="product.id" class="min-w-0">
            <ProductCard :product="product" compact />
        </li>
    </ul>
</template>
