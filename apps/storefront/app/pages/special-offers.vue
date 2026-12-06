<script setup lang="ts">
import type { ProductDTO } from "@medusajs/types"
import type { BreadcrumbItem } from "~/types/breadcrumbs"

import AppBreadcrumbs from "~/components/Shared/AppBreadcrumbs.vue"
import AppPagination from "~/components/Shared/AppPagination.vue"
import ListingToolbar from "~/components/Shared/ListingToolbar.vue"
import PageHeader from "~/components/Shared/PageHeader.vue"
import ProductGrid from "~/components/Shared/ProductGrid.vue"
import { useScrollToListStart } from "~/composables/shared/useScrollToListStart"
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
        sort: sort.value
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

const statusText = computed<string>(() =>
    isLoading.value ? "Loading offers…" : `${totalCount.value} ${totalCount.value === 1 ? "product" : "products"}`
)

// A page past the last one (an old or hand-edited ?page=) is a 404, as on the blog.
if (data.value && currentPage.value > totalPages.value) {
    throw createError({ statusCode: 404, statusMessage: "Page not found", fatal: true })
}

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

// Changing the sort starts again from page 1. It replaces the history entry, as the category sort does.
const sortModel = computed<string>({
    get: () => sort.value,
    set: (value) => void router.replace({ path: route.path, query: listingQuery(1, parseOnSaleSort(value)) })
})

const listStart = useTemplateRef<HTMLElement>("listStart")
useScrollToListStart(listStart, [currentPage, sort])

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

            <PageHeader title="Special offers" intro="Discounted products, priced for your delivery country." :page="currentPage" accent="rose">
                <p v-if="maxDiscount && !isLoading" class="text-lg font-bold text-rose-700">Up to {{ maxDiscount }}% off</p>
            </PageHeader>

            <div ref="listStart" class="scroll-mt-44">
                <ListingToolbar v-model:sort="sortModel" :status-text="statusText" :sort-options="ON_SALE_SORT_OPTIONS" />
            </div>

            <div v-if="regionStatus === 'error'" class="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-800" role="alert">
                <h2 class="font-semibold">{{ regionMessages.offers }}</h2>
                <p class="mt-1 text-sm">{{ regionMessages.description }}</p>
            </div>

            <div v-else-if="error && !isLoading" class="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-800" role="alert">
                <p>{{ regionMessages.offersError }}</p>
                <button
                    type="button"
                    class="mt-4 inline-flex min-h-11 items-center justify-center rounded-full bg-rose-800 px-5 text-sm font-semibold text-white hover:bg-rose-900 focus-visible:ring-2 focus-visible:ring-rose-800 focus-visible:ring-offset-2 focus-visible:outline-hidden"
                    @click="refresh()"
                >
                    {{ regionMessages.offersRetry }}
                </button>
            </div>

            <template v-else-if="isLoading || products.length">
                <ProductGrid :products="products" :loading="isLoading" :columns="5" />

                <AppPagination v-if="products.length" class="mt-10" label="Special offers pagination" :current-page="currentPage" :total-pages="totalPages" :page-href="pageHref" />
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
