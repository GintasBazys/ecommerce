<script setup lang="ts">
import { createReusableTemplate } from "@vueuse/core"

import CategoryFilterChips from "~/components/Category/CategoryFilterChips.vue"
import CategoryFiltersButton from "~/components/Category/CategoryFiltersButton.vue"
import CategoryFiltersDrawer from "~/components/Category/CategoryFiltersDrawer.vue"
import CategoryFiltersPanel from "~/components/Category/CategoryFiltersPanel.vue"
import CategoryResultsGrid from "~/components/Category/CategoryResultsGrid.vue"
import AppPagination from "~/components/Shared/AppPagination.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import ListingToolbar from "~/components/Shared/ListingToolbar.vue"
import NotFoundPageContent from "~/components/Shared/NotFoundPageContent.vue"
import { MIN_SEARCH_LENGTH } from "~/composables/shared/useProductSearch"
import { useScrollToListStart } from "~/composables/shared/useScrollToListStart"
import { useSearchListing } from "~/composables/shared/useSearchListing"
import { ALL_PRODUCTS_URL_HANDLE } from "~/utils/consts"

const { t } = useI18n()

definePageMeta({ layout: "default" })

const route = useRoute()

const productsStartRef = useTemplateRef<HTMLElement>("productsStartRef")
const isFilterDrawerOpen = ref<boolean>(false)
// The filter panel is defined once and rendered in both the desktop sidebar and the mobile drawer.
const [DefineFiltersPanel, FiltersPanel] = createReusableTemplate()

const {
    queryText,
    hasValidQuery,
    products,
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
    countLabel,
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

const hasResults = computed<boolean>(() => products.value.length > 0)
// Without matches and filters there is nothing to filter, so the sidebar and toolbar are left out.
const showRefinement = computed<boolean>(() => hasValidQuery.value && !errorMessage.value && (loading.value || hasResults.value || activeFilterCount.value > 0))
const noMatches = computed<boolean>(() => hasValidQuery.value && !showRefinement.value && !errorMessage.value)

useHead(() => ({
    title: `${queryText.value ? t("search.resultsFor", { query: queryText.value }) : t("search.products")} | Medusa Commerce`,
    meta: [
        {
            name: "description",
            content: queryText.value ? t("search.metaQuery", { query: queryText.value }) : t("search.meta")
        },
        { name: "robots", content: "noindex,follow" }
    ]
}))

useScrollToListStart(productsStartRef, [currentPage])
</script>

<template>
    <NotFoundPageContent v-if="isPageOutOfRange" :requested-path="route.fullPath" />
    <div v-else class="bg-surface-soft pb-16">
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
                <h1 class="truncate text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
                    <template v-if="queryText">{{ $t("search.resultsForQuoted", { query: queryText }) }}</template>
                    <template v-else>{{ $t("search.products") }}</template>
                </h1>
            </header>

            <!-- Always rendered, so screen readers announce the empty result; the toolbar announces counts when it shows. -->
            <p class="sr-only" aria-live="polite">{{ noMatches ? $t("search.noProducts") : "" }}</p>

            <div v-if="!hasValidQuery" class="mx-auto mt-6 max-w-xl rounded-2xl border border-slate-200 bg-white px-6 py-8 text-center">
                <h2 class="text-lg font-semibold text-ink-primary">{{ queryText ? $t("search.tooShort") : $t("search.start") }}</h2>
                <p class="mt-2 text-sm leading-6 text-ink-muted">{{ $t("search.hint", { min: MIN_SEARCH_LENGTH }) }}</p>
                <form class="mt-5 flex gap-2" role="search" @submit.prevent="submitQuery(searchInput)">
                    <label class="min-w-0 flex-1">
                        <span class="sr-only">{{ $t("search.products") }}</span>
                        <input
                            v-model="searchInput"
                            name="q"
                            type="search"
                            autocomplete="off"
                            :placeholder="$t('search.openLabel')"
                            class="h-11 w-full rounded-full border-2 border-slate-200 bg-white px-4 text-ink-primary focus:border-accent-500 focus:outline-hidden"
                        />
                    </label>
                    <BaseButton type="submit" variant="accent" class="min-h-11 px-5" :disabled="searchInput.trim().length < MIN_SEARCH_LENGTH">{{ $t("search.submit") }}</BaseButton>
                </form>
            </div>

            <div v-else-if="noMatches" class="mt-6 grid justify-items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-8 text-center">
                <h2 class="text-lg font-semibold text-ink-primary">{{ $t("search.noProducts") }}</h2>
                <p class="max-w-xl text-sm leading-6 text-ink-muted">{{ $t("search.noProductsHint") }}</p>
                <NuxtLinkLocale :to="ALL_PRODUCTS_URL_HANDLE" class="ui-btn-accent min-h-11 px-6">{{ $t("search.browse") }}</NuxtLinkLocale>
            </div>

            <div v-else class="mt-2 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start lg:gap-8">
                <!-- Not sticky: a long filter list scrolls with the page instead of being cut off at the viewport. -->
                <aside v-if="showRefinement" class="hidden lg:block" aria-labelledby="desktop-search-filter-title">
                    <h2 id="desktop-search-filter-title" class="flex min-h-12 items-center border-b border-slate-200 text-base font-bold text-ink-primary">{{ $t("listing.filters") }}</h2>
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
                        <AppPagination class="mt-10" :label="$t('search.pagination')" :page="currentPage" :total-pages="totalPages" :page-href="pageHref" />
                        <p class="mt-3 text-center text-sm text-ink-subtle">{{ paginationLabel }}</p>
                    </template>
                </div>
            </div>
        </div>

        <CategoryFiltersDrawer v-model="isFilterDrawerOpen" :active-filter-count="activeFilterCount" :count-label="countLabel" @clear-all="clearAllFilters">
            <FiltersPanel />
        </CategoryFiltersDrawer>
    </div>
</template>
