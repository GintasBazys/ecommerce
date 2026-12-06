<script setup lang="ts">
import type { CategoryProduct } from "~/types/category-listing"

import ProductGrid from "~/components/Shared/ProductGrid.vue"
import { ALL_PRODUCTS_URL_HANDLE } from "~/utils/consts"

defineProps<{
    loading: boolean
    errorMessage: string | null
    products: CategoryProduct[]
    hasActiveFilters: boolean
    retryable: boolean
}>()

const emit = defineEmits<{
    clearAll: []
    retry: []
}>()

const { localizedPath } = useLocalizedPath()
const allProductsPath = computed<string>(() => localizedPath(ALL_PRODUCTS_URL_HANDLE))
</script>

<template>
    <div v-if="errorMessage" class="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-800" role="alert">
        <h2 class="font-semibold">Products could not be loaded.</h2>
        <p class="mt-1 text-sm">{{ errorMessage }}</p>
        <button v-if="retryable" type="button" class="ui-btn-primary mt-4 px-5" @click="emit('retry')">Try again</button>
    </div>

    <ProductGrid v-else-if="loading || products.length" :products="products" :loading="loading" :columns="4" />

    <div v-else-if="hasActiveFilters" class="rounded-2xl border border-slate-200 bg-white p-6 text-center sm:p-10">
        <h2 class="text-xl font-bold text-slate-950">No products match these filters</h2>
        <p class="mx-auto mt-2 max-w-md text-base text-slate-600">Try removing a filter or two.</p>
        <button type="button" class="ui-btn-primary mt-5 px-6" @click="emit('clearAll')">Clear all filters</button>
    </div>

    <div v-else class="rounded-2xl border border-slate-200 bg-white p-6 text-center sm:p-10">
        <h2 class="text-xl font-bold text-slate-950">No products here yet</h2>
        <p class="mx-auto mt-2 max-w-md text-base text-slate-600">New products are added regularly. In the meantime, browse the full range.</p>
        <NuxtLink :to="allProductsPath" class="ui-btn-primary mt-5 px-6">Shop all products</NuxtLink>
    </div>
</template>
