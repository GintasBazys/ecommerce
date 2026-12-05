<script setup lang="ts">
import type { ProductDTO } from "@medusajs/types"
import type { SearchResponse } from "~/types/interfaces"

import BaseButton from "~/components/Shared/BaseButton.vue"
import { MIN_SEARCH_LENGTH } from "~/composables/shared/useProductSearch"
import { ALL_PRODUCTS_URL_HANDLE } from "~/utils/consts"

definePageMeta({ layout: "default" })

const route = useRoute()
const router = useRouter()
const { regionStoreId, selectedCountryCode, status: regionStatus } = storeToRefs(useRegionStore())
const { currentLocale } = storeToRefs(useLocaleStore())
const regionMessages = computed(() => getErrorMessages(currentLocale.value).region)
const { localizedPath } = useLocalizedPath()

const searchInput = ref<string>(String(route.query.q || ""))
const queryText = computed<string>(() => String(route.query.q || "").trim())
const sortOption = computed<string>(() => String(route.query.sort || "relevance"))
const inStockOnly = computed<boolean>(() => String(route.query.in_stock_only || "false") === "true")
const resultLimit = computed<number>(() => {
    const limit = Number(route.query.limit || 24)
    return Number.isInteger(limit) && limit > 0 ? Math.min(limit, 96) : 24
})
const regionUnavailable = computed<boolean>(() => regionStatus.value === "error")
const canSearch = computed<boolean>(
    () => regionStatus.value === "ready" && queryText.value.length >= MIN_SEARCH_LENGTH && Boolean(regionStoreId.value && selectedCountryCode.value)
)
const searchKey = computed(() => JSON.stringify([
    "search-results",
    canSearch.value,
    queryText.value,
    regionStoreId.value,
    selectedCountryCode.value,
    sortOption.value,
    inStockOnly.value,
    resultLimit.value
]))

const { data, pending, error, refresh } = await useAsyncData<SearchResponse>(
    searchKey,
    async (_nuxtApp, { signal }) => {
        if (!canSearch.value) {
            return { products: [], count: 0 }
        }

        return $fetch<SearchResponse>("/api/search", {
            method: "POST",
            signal,
            query: {
                region_id: regionStoreId.value,
                country_code: selectedCountryCode.value,
                sort: sortOption.value,
                in_stock_only: inStockOnly.value,
                limit: resultLimit.value
            },
            body: {
                q: queryText.value
            }
        })
    }
)

const products = computed<ProductDTO[]>(() => data.value?.products ?? [])
const resultCount = computed<number>(() => Number(data.value?.count ?? products.value.length))
const canLoadMore = computed<boolean>(() => products.value.length < resultCount.value)
const searchPath = computed<string>(() => localizedPath("/search"))
const allProductsPath = computed<string>(() => localizedPath(ALL_PRODUCTS_URL_HANDLE))

useHead(() => ({
    title: queryText.value ? `Search results for ${queryText.value} | Medusa Commerce` : "Search products | Medusa Commerce",
    meta: [
        {
            name: "description",
            content: queryText.value ? `Search the catalog for ${queryText.value}.` : "Search the product catalog."
        },
        { name: "robots", content: "noindex,follow" }
    ]
}))

async function submitSearch(): Promise<void> {
    const nextQuery = searchInput.value.trim()

    if (nextQuery.length < MIN_SEARCH_LENGTH) {
        return
    }

    await router.push({ path: searchPath.value, query: { q: nextQuery, sort: sortOption.value, in_stock_only: inStockOnly.value ? "true" : undefined } })
}

async function updateSearchRefinement(nextQuery: Record<string, string | undefined>): Promise<void> {
    await router.push({
        path: searchPath.value,
        query: {
            q: queryText.value,
            sort: nextQuery.sort ?? sortOption.value,
            in_stock_only: nextQuery.in_stock_only ?? (inStockOnly.value ? "true" : undefined),
            limit: nextQuery.limit
        }
    })
}

async function loadMoreResults(): Promise<void> {
    await updateSearchRefinement({ limit: String(Math.min(resultLimit.value + 24, 96)) })
}
</script>

<template>
    <div class="bg-slate-50 pb-12">
        <div class="mx-auto w-full max-w-7xl px-4 pt-5 sm:px-6 lg:pt-6">
            <header class="flex flex-col gap-3 border-b border-slate-200 pb-4 md:flex-row md:items-end md:justify-between">
                <div class="min-w-0">
                    <h1 class="truncate text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                        <template v-if="queryText">Results for “{{ queryText }}”</template>
                        <template v-else>Search products</template>
                    </h1>
                    <p v-if="canSearch && !pending && !error" class="mt-1 text-sm text-slate-600" aria-live="polite">
                        {{ resultCount }} product{{ resultCount === 1 ? "" : "s" }} found
                    </p>
                </div>

                <div v-if="canSearch" class="flex items-center justify-between gap-3 md:justify-end">
                    <label class="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
                        <input
                            type="checkbox"
                            class="h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-200"
                            :checked="inStockOnly"
                            @change="updateSearchRefinement({ in_stock_only: ($event.target as HTMLInputElement).checked ? 'true' : undefined, limit: undefined })"
                        />
                        In stock only
                    </label>
                    <label class="flex items-center gap-2 text-sm font-medium text-slate-700">
                        <span class="sr-only whitespace-nowrap sm:not-sr-only">Sort by</span>
                        <select
                            :value="sortOption"
                            class="h-10 rounded-xl border border-slate-300 bg-white pr-8 pl-3 text-sm font-medium text-slate-900 focus:border-amber-500 focus:ring-2 focus:ring-amber-100 focus:outline-hidden"
                            @change="updateSearchRefinement({ sort: ($event.target as HTMLSelectElement).value, limit: undefined })"
                        >
                            <option value="relevance">Relevance</option>
                            <option value="newest">Newest</option>
                            <option value="price_asc">Price: low to high</option>
                            <option value="price_desc">Price: high to low</option>
                        </select>
                    </label>
                </div>
            </header>

            <section class="mt-4" aria-live="polite">
                <div v-if="!queryText || queryText.length < MIN_SEARCH_LENGTH" class="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white px-6 py-8 text-center">
                    <h2 class="text-lg font-semibold text-slate-950">{{ queryText ? "Search term is too short." : "Start with a search term." }}</h2>
                    <p class="mt-2 text-sm leading-6 text-slate-600">Enter at least {{ MIN_SEARCH_LENGTH }} characters to search by product name, details, or SKU.</p>
                    <form class="mt-5 flex gap-2" @submit.prevent="submitSearch">
                        <label class="min-w-0 flex-1">
                            <span class="sr-only">Search products</span>
                            <input
                                v-model="searchInput"
                                name="q"
                                type="search"
                                autocomplete="off"
                                placeholder="Search products…"
                                class="h-11 w-full rounded-full border-2 border-slate-200 bg-white px-4 text-slate-900 focus:border-amber-500 focus:outline-hidden"
                            />
                        </label>
                        <BaseButton type="submit" variant="accent" class="min-h-11 px-5" :disabled="searchInput.trim().length < MIN_SEARCH_LENGTH">Search</BaseButton>
                    </form>
                </div>

                <div v-else-if="regionUnavailable" class="rounded-2xl border border-rose-200 bg-rose-50 px-6 py-8 text-center" role="status">
                    <h2 class="text-lg font-semibold text-slate-950">{{ regionMessages.products }}</h2>
                    <p class="mt-2 text-sm leading-6 text-rose-700">{{ regionMessages.description }}</p>
                </div>

                <ul v-else-if="canSearch && pending" class="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6" aria-label="Loading results">
                    <li v-for="n in 12" :key="n" class="rounded-2xl border border-slate-200 bg-white p-2">
                        <div class="aspect-square w-full animate-pulse rounded-xl bg-slate-200"></div>
                        <div class="mt-3 h-4 w-1/2 animate-pulse rounded bg-slate-200"></div>
                        <div class="mt-2 h-3 w-5/6 animate-pulse rounded bg-slate-200"></div>
                    </li>
                </ul>

                <div v-else-if="canSearch && error" class="grid justify-items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-6 py-8 text-center" role="alert">
                    <h2 class="text-lg font-semibold text-slate-950">Search could not be loaded.</h2>
                    <p class="text-sm leading-6 text-rose-700">Please try again.</p>
                    <BaseButton type="button" variant="accent" @click="refresh">Try again</BaseButton>
                </div>

                <div v-else-if="canSearch && products.length">
                    <ul class="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                        <li v-for="product in products" :key="product.id" class="min-w-0">
                            <ProductCard :product="product" compact />
                        </li>
                    </ul>
                    <div v-if="canLoadMore" class="mt-6 flex flex-col items-center gap-2">
                        <p class="text-sm text-slate-600">Showing {{ products.length }} of {{ resultCount }}</p>
                        <BaseButton type="button" variant="secondary" class="px-6" @click="loadMoreResults">Load more products</BaseButton>
                    </div>
                </div>

                <div v-else-if="canSearch" class="grid justify-items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-8 text-center">
                    <h2 class="text-lg font-semibold text-slate-950">No products found.</h2>
                    <p class="max-w-xl text-sm leading-6 text-slate-600">Try a different product name, category, or SKU.</p>
                    <NuxtLink :to="allProductsPath" class="ui-btn-accent min-h-11 px-6">Browse products</NuxtLink>
                </div>
            </section>
        </div>
    </div>
</template>
