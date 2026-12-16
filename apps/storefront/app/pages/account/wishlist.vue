<script setup lang="ts">
import ProductCard from "~/components/Product/ProductCard.vue"
import AlertMessage from "~/components/Shared/AlertMessage.vue"
import { ALL_PRODUCTS_URL_HANDLE } from "~/utils/consts"

definePageMeta({
    layout: "account",
    middleware: ["auth"]
})

const SKELETON_CARDS = 4

const wishlistStore = useWishlistStore()
const { items, loading } = storeToRefs(wishlistStore)

await wishlistStore.loadWishlist()

const availableItems = computed(() => items.value.filter((item) => item.product))
const missingCount = computed<number>(() => items.value.length - availableItems.value.length)
</script>

<template>
    <div class="grid gap-5">
        <AlertMessage v-if="missingCount" tone="warning">
            {{ $t("account.wishlist.missing", missingCount) }}
        </AlertMessage>

        <ul v-if="loading && !items.length" class="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4" role="status">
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

        <template v-else-if="availableItems.length">
            <p class="text-sm text-ink-muted">
                {{ $t("account.savedProducts", availableItems.length) }}. {{ $t("account.wishlist.removeHint") }}
            </p>
            <ul class="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4" role="list">
                <li v-for="item in availableItems" :key="item.id" class="min-w-0">
                    <ProductCard v-if="item.product" :product="item.product" compact />
                </li>
            </ul>
        </template>

        <section v-else class="max-w-xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8" aria-labelledby="empty-wishlist-title">
            <h2 id="empty-wishlist-title" class="text-xl font-bold text-ink-primary">{{ $t("account.wishlist.emptyTitle") }}</h2>
            <p class="mt-2 text-sm leading-6 text-ink-muted">{{ $t("account.wishlist.emptyText") }}</p>
            <NuxtLinkLocale :to="ALL_PRODUCTS_URL_HANDLE" class="ui-btn-accent mt-5 px-6">{{ $t("account.home.browseProducts") }}</NuxtLinkLocale>
        </section>
    </div>
</template>
