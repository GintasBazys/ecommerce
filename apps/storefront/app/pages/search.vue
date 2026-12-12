<script setup lang="ts">
import { createReusableTemplate, useMediaQuery } from "@vueuse/core"

import CategoryFilterChips from "~/components/Category/CategoryFilterChips.vue"
import CategoryFiltersButton from "~/components/Category/CategoryFiltersButton.vue"
import CategoryFiltersPanel from "~/components/Category/CategoryFiltersPanel.vue"
import CategoryResultsGrid from "~/components/Category/CategoryResultsGrid.vue"
import AppPagination from "~/components/Shared/AppPagination.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import BaseModal from "~/components/Shared/BaseModal.vue"
import ListingToolbar from "~/components/Shared/ListingToolbar.vue"
import NotFoundPageContent from "~/components/Shared/NotFoundPageContent.vue"
import { MIN_SEARCH_LENGTH } from "~/composables/shared/useProductSearch"
import { useScrollToListStart } from "~/composables/shared/useScrollToListStart"
import { useSearchListing } from "~/composables/shared/useSearchListing"
import { ALL_PRODUCTS_URL_HANDLE } from "~/utils/consts"

definePageMeta({ layout: "default" })

const route = useRoute()

const productsStartRef = useTemplateRef<HTMLElement>("productsStartRef")
const mobileFilterTitleId = "mobile-search-filter-title"
const isFilterDrawerOpen = ref<boolean>(false)
// The filter panel is defined once and rendered in both the desktop sidebar and the mobile drawer.
const [DefineFiltersPanel, FiltersPanel] = createReusableTemplate()

const {
    queryText,
    hasValidQuery,
    products,
    totalCount,
    loading,
    errorMessage,
    regionUnavailable,
    facets,
    priceBounds,
    sortOptions,
    sortOption,
    selectedCategoryIds,
    selectedCollectionIds,
    selectedTypeIds,
    selectedTagIds,
    selectedPrice,
    inStockOnly,
    currentPage,
    totalPages,
    isPageOutOfRange,
    activeFilterCount,
    activeFilterChips,
    statusText,
    paginationLabel,
    pageHref,
    retry,
    submitQuery,
    clearAllFilters,
    removeFilterChip
} = await useSearchListing()

const searchInput = ref<string>(queryText.value)
watch(queryText, (value) => {
    searchInput.value = value
})

const showResults = computed<boolean>(() => hasValidQuery.value)
const hasResults = computed<boolean>(() => products.value.length > 0)
// Without matches and filters there is nothing to filter, so the sidebar and toolbar are left out.
const showRefinement = computed<boolean>(() => showResults.value && !errorMessage.value && (loading.value || hasResults.value || activeFilterCount.value > 0))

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

useScrollToListStart(productsStartRef, [currentPage])

// The drawer is hidden from the lg breakpoint up, so close it if the window grows past it while open.
const isDesktop = useMediaQuery("(min-width: 1024px)")
watch(isDesktop, (desktop) => {
    if (desktop) {
        isFilterDrawerOpen.value = false
    }
})
</script>

<template>
    <NotFoundPageContent v-if="isPageOutOfRange" :requested-path="route.fullPath" />
    <div v-else class="bg-slate-50 pb-16">
        <DefineFiltersPanel>
            <CategoryFiltersPanel
                v-model:selected-child-category-ids="selectedCategoryIds"
                v-model:selected-collection-ids="selectedCollectionIds"
                v-model:selected-type-ids="selectedTypeIds"
                v-model:selected-tag-ids="selectedTagIds"
                v-model:price="selectedPrice"
                v-model:in-stock-only="inStockOnly"
                :child-category-facets="facets.categories"
                :facets="facets"
                :price-bounds="priceBounds"
            />
        </DefineFiltersPanel>

        <div class="mx-auto w-full max-w-7xl px-4 pt-5 sm:px-6 lg:pt-6">
            <header class="border-b border-slate-200 pb-4">
                <h1 class="truncate text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                    <template v-if="queryText">Results for “{{ queryText }}”</template>
                    <template v-else>Search products</template>
                </h1>
            </header>

            <div v-if="!showResults" class="mx-auto mt-6 max-w-xl rounded-2xl border border-slate-200 bg-white px-6 py-8 text-center">
                <h2 class="text-lg font-semibold text-slate-950">{{ queryText ? "Search term is too short." : "Start with a search term." }}</h2>
                <p class="mt-2 text-sm leading-6 text-slate-600">Enter at least {{ MIN_SEARCH_LENGTH }} characters to search by product name, details, or SKU.</p>
                <form class="mt-5 flex gap-2" role="search" @submit.prevent="submitQuery(searchInput)">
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

            <div v-else-if="!showRefinement && !errorMessage" class="mt-6 grid justify-items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-8 text-center" role="status">
                <h2 class="text-lg font-semibold text-slate-950">No products found.</h2>
                <p class="max-w-xl text-sm leading-6 text-slate-600">Check the spelling, or try a different product name, category, or SKU.</p>
                <NuxtLink :to="ALL_PRODUCTS_URL_HANDLE" class="ui-btn-accent min-h-11 px-6">Browse products</NuxtLink>
            </div>

            <div v-else class="mt-2 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start lg:gap-8">
                <!-- Not sticky: a long filter list scrolls with the page instead of being cut off at the viewport. -->
                <aside v-if="showRefinement" class="hidden lg:block" aria-labelledby="desktop-search-filter-title">
                    <h2 id="desktop-search-filter-title" class="flex min-h-12 items-center border-b border-slate-200 text-base font-bold text-slate-950">Filters</h2>
                    <FiltersPanel />
                </aside>

                <div ref="productsStartRef" class="min-w-0 scroll-mt-44 lg:col-start-2">
                    <ListingToolbar v-if="showRefinement" v-model:sort="sortOption" :status-text="statusText" :sort-options="sortOptions">
                        <CategoryFiltersButton :active-filter-count="activeFilterCount" @click="isFilterDrawerOpen = true" />
                    </ListingToolbar>

                    <CategoryFilterChips :chips="activeFilterChips" @remove="removeFilterChip" @clear-all="clearAllFilters" />

                    <CategoryResultsGrid
                        :loading="loading"
                        :error-message="errorMessage"
                        :products="products"
                        :has-active-filters="activeFilterCount > 0"
                        :retryable="!regionUnavailable"
                        @retry="retry"
                        @clear-all="clearAllFilters"
                    />

                    <template v-if="hasResults">
                        <AppPagination class="mt-10" label="Search results pagination" :current-page="currentPage" :total-pages="totalPages" :page-href="pageHref" />
                        <p class="mt-3 text-center text-sm text-slate-500">{{ paginationLabel }}</p>
                    </template>
                </div>
            </div>
        </div>

        <BaseModal v-model="isFilterDrawerOpen" :title-id="mobileFilterTitleId" :show-close-button="false" mobile-mode="drawer">
            <template #default="{ close }">
                <div class="sticky top-0 z-10 flex min-h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4">
                    <h2 :id="mobileFilterTitleId" class="text-base font-bold text-slate-950">Filters</h2>
                    <button
                        type="button"
                        class="inline-flex h-11 w-11 items-center justify-center rounded-full text-slate-700 hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-hidden"
                        aria-label="Close filters"
                        @click="close"
                    >
                        <svg viewBox="0 0 20 20" fill="none" class="h-5 w-5" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                            <path d="M5 5L15 15" stroke-linecap="round" />
                            <path d="M15 5L5 15" stroke-linecap="round" />
                        </svg>
                    </button>
                </div>

                <div class="px-4">
                    <FiltersPanel />
                </div>

                <div class="sticky bottom-0 grid grid-cols-2 gap-3 border-t border-slate-200 bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
                    <button type="button" class="ui-btn-secondary" :disabled="!activeFilterCount" @click="clearAllFilters">Clear all</button>
                    <button type="button" class="ui-btn-primary" @click="close">Show {{ totalCount }} {{ totalCount === 1 ? "product" : "products" }}</button>
                </div>
            </template>
        </BaseModal>
    </div>
</template>
