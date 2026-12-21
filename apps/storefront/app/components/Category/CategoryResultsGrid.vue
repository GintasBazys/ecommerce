<script setup lang="ts">
import type { ProductCardProduct } from "~~/shared/product-card"

import BaseButton from "~/components/Shared/BaseButton.vue"
import ProductGrid from "~/components/Shared/ProductGrid.vue"
import { allProductsPath } from "~/utils/consts"

defineProps<{
    loading: boolean
    errorMessage: string | null
    products: ProductCardProduct[]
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
        <h2 class="font-semibold">{{ $t("errors.region.products") }}</h2>
        <p class="mt-1 text-sm">{{ errorMessage }}</p>
        <BaseButton v-if="retryable" variant="primary" class="mt-4 px-5" @click="emit('retry')">{{ $t("common.tryAgain") }}</BaseButton>
    </div>

    <ProductGrid v-else-if="loading || products.length" :products="products" :loading="loading" :columns="4" />

    <div v-else-if="hasActiveFilters" class="rounded-2xl border border-slate-200 bg-white p-6 text-center sm:p-10">
        <h2 class="text-xl font-bold text-ink-primary">{{ $t("listing.noMatchTitle") }}</h2>
        <p class="mx-auto mt-2 max-w-md text-base text-ink-muted">{{ $t("listing.noMatchText") }}</p>
        <BaseButton variant="primary" class="mt-5 px-6" @click="emit('clearAll')">{{ $t("listing.clearAllFilters") }}</BaseButton>
    </div>

    <div v-else class="rounded-2xl border border-slate-200 bg-white p-6 text-center sm:p-10">
        <h2 class="text-xl font-bold text-ink-primary">{{ $t("listing.emptyTitle") }}</h2>
        <p class="mx-auto mt-2 max-w-md text-base text-ink-muted">{{ $t("listing.emptyText") }}</p>
        <NuxtLinkLocale :to="allProductsPath()" class="ui-btn-primary mt-5 px-6">{{ $t("errors.shopAll") }}</NuxtLinkLocale>
    </div>
</template>
