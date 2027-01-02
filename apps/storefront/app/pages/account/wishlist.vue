<script setup lang="ts">
import type { ProductListResponse } from "~/types/product"
import type { ProductCardProduct } from "~~/shared/product-card"

import ProductCard from "~/components/Product/ProductCard.vue"
import AlertMessage from "~/components/Shared/AlertMessage.vue"
import AppPagination from "~/components/Shared/AppPagination.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import { useApi } from "~/composables/shared/useApi"
import { useScrollToListStart } from "~/composables/shared/useScrollToListStart"
import { allProductsPath } from "~/utils/consts"

definePageMeta({
    layout: "account",
    middleware: ["auth"]
})

const PAGE_SIZE = 24
const SKELETON_CARDS = 4

const wishlistStore = useWishlistStore()
const { items, loadFailed } = storeToRefs(wishlistStore)
const { regionStoreId, selectedCountryCode, status: regionStatus } = storeToRefs(useRegionStore())

// On a full page load the init-app plugin has already loaded it.
if (import.meta.client && !useNuxtApp().isHydrating) {
    await wishlistStore.loadWishlist()
}

const page = ref<number>(1)
const listStart = useTemplateRef<HTMLElement>("listStart")
const totalPages = computed<number>(() => Math.max(1, Math.ceil(items.value.length / PAGE_SIZE)))
const pageItems = computed(() => items.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE))

// The store holds only which products are saved; the page loads the ones it shows, in one request.
const { data, status, error, refresh } = await useApi<ProductListResponse>("/api/products/products", {
    query: computed(() => ({
        ids: pageItems.value.map((item) => item.product_id).join(","),
        region_id: regionStoreId.value,
        country_code: selectedCountryCode.value
    })),
    enabled: computed<boolean>(() => regionStatus.value === "ready" && pageItems.value.length > 0)
})

// Built from the saved items, so a product leaves the page as soon as it is removed, before the next one loads in.
const products = computed<ProductCardProduct[]>(() => {
    const loaded = new Map((data.value?.products ?? []).map((product) => [product.id, product]))
    return pageItems.value.flatMap((item) => loaded.get(item.product_id) ?? [])
})
const missingCount = computed<number>(() => (status.value === "success" ? pageItems.value.length - products.value.length : 0))

// Removing the last product of the last page goes back a page.
watch(totalPages, (last) => {
    page.value = Math.min(page.value, last)
})

useScrollToListStart(listStart, [page])
</script>

<template>
    <AlertMessage v-if="loadFailed && !items.length">
        {{ $t("listing.loadError") }}
        <BaseButton type="button" class="font-semibold underline underline-offset-2" @click="wishlistStore.loadWishlist()">{{ $t("common.tryAgain") }}</BaseButton>
    </AlertMessage>

    <section v-else-if="!items.length" class="max-w-xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8" aria-labelledby="empty-wishlist-title">
        <h2 id="empty-wishlist-title" class="text-xl font-bold text-ink-primary">{{ $t("account.wishlist.emptyTitle") }}</h2>
        <p class="mt-2 text-sm leading-6 text-ink-muted">{{ $t("account.wishlist.emptyText") }}</p>
        <NuxtLinkLocale :to="allProductsPath()" class="ui-btn-accent mt-5 px-6">{{ $t("account.home.browseProducts") }}</NuxtLinkLocale>
    </section>

    <div v-else ref="listStart" class="grid scroll-mt-44 gap-5">
        <AlertMessage v-if="error || regionStatus === 'error'">
            {{ $t("listing.loadError") }}
            <BaseButton v-if="error" type="button" class="font-semibold underline underline-offset-2" @click="refresh()">{{ $t("common.tryAgain") }}</BaseButton>
        </AlertMessage>
        <AlertMessage v-else-if="missingCount" tone="warning">
            {{ $t("account.wishlist.missing", missingCount) }}
        </AlertMessage>

        <p class="text-sm text-ink-muted">
            {{ $t("account.savedProducts", items.length) }}. {{ $t("account.wishlist.removeHint") }}
        </p>

        <ul v-if="products.length" class="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4" role="list">
            <li v-for="product in products" :key="product.id" class="min-w-0">
                <ProductCard :product="product" compact />
            </li>
        </ul>

        <ul v-else-if="status === 'pending'" class="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4" role="status">
            <li class="sr-only">{{ $t("account.wishlist.loading") }}</li>
            <li v-for="n in SKELETON_CARDS" :key="n" class="overflow-hidden rounded-2xl border border-slate-200 bg-white" aria-hidden="true">
                <div class="aspect-square animate-pulse bg-slate-100"></div>
                <div class="grid gap-2 p-3">
                    <div class="h-5 w-1/3 animate-pulse rounded bg-slate-100"></div>
                    <div class="h-4 w-4/5 animate-pulse rounded bg-slate-100"></div>
                    <div class="mt-2 h-10 animate-pulse rounded-full bg-slate-100"></div>
                </div>
            </li>
        </ul>

        <AppPagination v-model:page="page" :total-pages="totalPages" />
    </div>
</template>
