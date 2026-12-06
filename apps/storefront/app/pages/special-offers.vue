<script setup lang="ts">
import type { ProductDTO } from "@medusajs/types"
import type { BreadcrumbItem } from "~/types/breadcrumbs"

import AppBreadcrumbs from "~/components/Shared/AppBreadcrumbs.vue"
import AppPagination from "~/components/Shared/AppPagination.vue"
import BaseSelect from "~/components/Shared/BaseSelect.vue"
import { useSiteIdentity } from "~/composables/shared/useStructuredData"
import { ALL_PRODUCTS_URL_HANDLE } from "~/utils/consts"
import { createLocalizedAlternateLinks, type HeadLink } from "~/utils/locale"
import { parsePageQuery } from "~/utils/pagination"
import {
    DEFAULT_ON_SALE_SORT,
    ON_SALE_SORT_OPTIONS,
    type OnSaleProductsResponse,
    type OnSaleSort,
    parseOnSaleSort
} from "~~/shared/on-sale"

// Sale listing: a compact header with the best saving, a sort control and a dense product grid,
// paginated with ?page=N (and ?sort= when not the default).
const PAGE_SIZE = 20
const SKELETON_CARDS = 10

const route = useRoute()
const router = useRouter()
const { siteName, absoluteUrl } = useSiteIdentity()
const { localizedPath } = useLocalizedPath()
const { regionStoreId, selectedCountryCode, status: regionStatus } = storeToRefs(useRegionStore())
const { currentLocale } = storeToRefs(useLocaleStore())
const regionMessages = computed(() => getErrorMessages(currentLocale.value).region)

const offersPath = computed<string>(() => localizedPath("/special-offers"))
const allProductsPath = computed<string>(() => localizedPath(ALL_PRODUCTS_URL_HANDLE))
const breadcrumbItems = computed<BreadcrumbItem[]>(() => [{ label: "Home", to: localizedPath("/") }, { label: "Special offers" }])

const currentPage = computed<number>(() => parsePageQuery(route.query.page))
const sort = computed<OnSaleSort>(() => parseOnSaleSort(route.query.sort))
const offset = computed<number>(() => (currentPage.value - 1) * PAGE_SIZE)

const { data, pending, error, refresh } = await useFetch<OnSaleProductsResponse>("/api/products/on-sale", {
    params: computed(() => ({
        ...(regionStoreId.value ? { region_id: regionStoreId.value } : {}),
        ...(selectedCountryCode.value ? { country_code: selectedCountryCode.value } : {}),
        limit: PAGE_SIZE,
        offset: offset.value,
        sort: sort.value,
        view: "card"
    })),
    immediate: regionStatus.value === "ready",
    watch: false
})

// Prices depend on the region, so the list only loads once the region is known.
watch([regionStoreId, selectedCountryCode, regionStatus, currentPage, sort], () => {
    if (regionStatus.value === "ready") {
        void refresh()
    }
})

const products = computed<ProductDTO[]>(() => data.value?.products ?? [])
const totalCount = computed<number>(() => data.value?.count ?? 0)
const maxDiscount = computed<number>(() => data.value?.max_discount_percent ?? 0)
const totalPages = computed<number>(() => Math.max(1, Math.ceil(totalCount.value / PAGE_SIZE)))
const isLoading = computed<boolean>(() => regionStatus.value !== "ready" || pending.value)

const countLabel = computed<string>(() => `${totalCount.value} ${totalCount.value === 1 ? "product" : "products"}`)

function listingQuery(page: number, nextSort: OnSaleSort): Record<string, string> {
    return {
        ...(nextSort !== DEFAULT_ON_SALE_SORT ? { sort: nextSort } : {}),
        ...(page > 1 ? { page: String(page) } : {})
    }
}

function pageHref(page: number): string {
    const query = new URLSearchParams(listingQuery(page, sort.value)).toString()
    return query ? `${offersPath.value}?${query}` : offersPath.value
}

// Changing the sort starts again from page 1.
const sortModel = computed<string>({
    get: () => sort.value,
    set: (value) => void router.push({ path: route.path, query: listingQuery(1, parseOnSaleSort(value)) })
})

// Bring the reader back to the top of the grid when they change page or sort.
const listStart = useTemplateRef<HTMLElement>("listStart")
watch([currentPage, sort], async () => {
    if (!import.meta.client) {
        return
    }

    await nextTick()
    listStart.value?.scrollIntoView({ behavior: "smooth", block: "start" })
})

// Sorted views point search engines at the default order; each page is its own canonical URL.
const canonicalUrl = computed<string>(() => absoluteUrl(currentPage.value > 1 ? `${offersPath.value}?page=${currentPage.value}` : offersPath.value))
const metaTitle = computed<string>(() => `Special offers${currentPage.value > 1 ? ` - Page ${currentPage.value}` : ""} | ${siteName.value}`)
const metaDescription = "Shop discounted products at Medusa Commerce. Sale prices update automatically for your delivery country."

useSeoMeta({
    title: metaTitle,
    description: metaDescription,
    ogTitle: metaTitle,
    ogDescription: metaDescription,
    ogType: "website",
    ogUrl: canonicalUrl
})

useHead(() => {
    const links: HeadLink[] = [{ rel: "canonical", href: canonicalUrl.value }]

    if (currentPage.value === 1) {
        links.push(...createLocalizedAlternateLinks(offersPath.value, absoluteUrl))
    }

    return { link: links }
})
</script>

<template>
    <div class="bg-slate-50 pb-16">
        <div class="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8">
            <AppBreadcrumbs :items="breadcrumbItems" class="mb-5" />

            <header class="mb-6 grid gap-2">
                <span class="h-1 w-10 rounded-full bg-rose-600" aria-hidden="true"></span>
                <h1 class="text-3xl leading-tight font-bold tracking-tight text-slate-950 sm:text-4xl">
                    Special offers
                    <span v-if="currentPage > 1" class="text-slate-400"> · Page {{ currentPage }}</span>
                </h1>
                <p v-if="maxDiscount && !isLoading" class="text-lg font-bold text-rose-700">Up to {{ maxDiscount }}% off</p>
                <p class="text-base text-slate-600">Discounted products, priced for your delivery country.</p>
            </header>

            <div
                ref="listStart"
                class="mb-5 flex scroll-mt-44 flex-wrap items-center justify-between gap-3 border-y border-slate-200 py-3"
            >
                <p class="text-sm font-semibold text-slate-700" aria-live="polite">
                    {{ isLoading ? "Loading offers…" : countLabel }}
                </p>
                <label class="flex items-center gap-2 text-sm text-slate-600">
                    Sort by
                    <span class="w-48">
                        <BaseSelect v-model="sortModel" :options="ON_SALE_SORT_OPTIONS" option-label-key="text" :disabled="isLoading" />
                    </span>
                </label>
            </div>

            <div v-if="regionStatus === 'error'" class="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-800" role="alert">
                <h2 class="font-semibold">{{ regionMessages.offers }}</h2>
                <p class="mt-1 text-sm">{{ regionMessages.description }}</p>
            </div>

            <ul v-else-if="isLoading" class="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5" aria-hidden="true">
                <li v-for="n in SKELETON_CARDS" :key="n" class="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                    <div class="aspect-square animate-pulse bg-slate-100"></div>
                    <div class="grid gap-2 p-3">
                        <div class="h-5 w-1/3 animate-pulse rounded bg-slate-100"></div>
                        <div class="h-4 w-4/5 animate-pulse rounded bg-slate-100"></div>
                        <div class="mt-2 h-10 animate-pulse rounded-full bg-slate-100"></div>
                    </div>
                </li>
            </ul>

            <div v-else-if="error" class="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-800" role="alert">
                <p>{{ regionMessages.offersError }}</p>
                <button
                    type="button"
                    class="mt-4 inline-flex min-h-11 items-center justify-center rounded-full bg-rose-800 px-5 text-sm font-semibold text-white hover:bg-rose-900 focus-visible:ring-2 focus-visible:ring-rose-800 focus-visible:ring-offset-2 focus-visible:outline-hidden"
                    @click="refresh()"
                >
                    {{ regionMessages.offersRetry }}
                </button>
            </div>

            <template v-else-if="products.length">
                <ul class="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5" role="list">
                    <li v-for="product in products" :key="product.id">
                        <ProductCard :product="product" compact />
                    </li>
                </ul>

                <AppPagination class="mt-10" label="Special offers pagination" :current-page="currentPage" :total-pages="totalPages" :page-href="pageHref" />
            </template>

            <div v-else class="rounded-2xl border border-slate-200 bg-white p-6 text-center sm:p-10">
                <h2 class="text-xl font-bold text-slate-950">No offers right now</h2>
                <p class="mx-auto mt-2 max-w-md text-base text-slate-600">
                    Discounted products appear here automatically as soon as a sale starts. In the meantime, browse the full range.
                </p>
                <NuxtLink :to="allProductsPath" class="ui-btn-primary mt-5 px-6">Shop all products</NuxtLink>
            </div>
        </div>
    </div>
</template>
