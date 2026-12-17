<script setup lang="ts">
import type { ProductDTO } from "@medusajs/types"

import BaseButton from "~/components/Shared/BaseButton.vue"
import ProductGrid from "~/components/Shared/ProductGrid.vue"
import { ALL_PRODUCTS_URL_HANDLE } from "~/utils/consts"

defineProps<{
    loading: boolean
    errorMessage: string | null
    products: ProductDTO[]
    hasActiveFilters: boolean
    retryable: boolean
}>()

const emit = defineEmits<{
    clearAll: []
    retry: []
}>()
</script>

<template>
    <div v-if="errorMessage" class="rounded-2xl border border-danger-200 bg-danger-50 p-6 text-danger-800" role="alert">
        <h2 class="font-semibold">Products could not be loaded.</h2>
        <p class="mt-1 text-sm">{{ errorMessage }}</p>
        <BaseButton v-if="retryable" variant="primary" class="mt-4 px-5" @click="emit('retry')">Try again</BaseButton>
    </div>

    <ProductGrid v-else-if="loading || products.length" :products="products" :loading="loading" :columns="4" />

    <div v-else-if="hasActiveFilters" class="rounded-2xl border border-slate-200 bg-white p-6 text-center sm:p-10">
        <h2 class="text-xl font-bold text-ink-primary">No products match these filters</h2>
        <p class="mx-auto mt-2 max-w-md text-base text-ink-muted">Try removing a filter or two.</p>
        <BaseButton variant="primary" class="mt-5 px-6" @click="emit('clearAll')">Clear all filters</BaseButton>
    </div>

    <div v-else class="rounded-2xl border border-slate-200 bg-white p-6 text-center sm:p-10">
        <h2 class="text-xl font-bold text-ink-primary">No products here yet</h2>
        <p class="mx-auto mt-2 max-w-md text-base text-ink-muted">New products are added regularly. In the meantime, browse the full range.</p>
        <NuxtLinkLocale :to="ALL_PRODUCTS_URL_HANDLE" class="ui-btn-primary mt-5 px-6">Shop all products</NuxtLinkLocale>
    </div>
</template>
