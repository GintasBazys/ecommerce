<script setup lang="ts">
import { createReusableTemplate, useMediaQuery } from "@vueuse/core"

import CategoryFilterChips from "~/components/Category/CategoryFilterChips.vue"
import CategoryFiltersButton from "~/components/Category/CategoryFiltersButton.vue"
import CategoryFiltersPanel from "~/components/Category/CategoryFiltersPanel.vue"
import CategoryPageHeader from "~/components/Category/CategoryPageHeader.vue"
import CategoryResultsGrid from "~/components/Category/CategoryResultsGrid.vue"
import AppPagination from "~/components/Shared/AppPagination.vue"
import BaseModal from "~/components/Shared/BaseModal.vue"
import ListingToolbar from "~/components/Shared/ListingToolbar.vue"
import NotFoundPageContent from "~/components/Shared/NotFoundPageContent.vue"
import { useCategoryListing } from "~/composables/category/useCategoryListing"
import { useCategoryPageData } from "~/composables/category/useCategoryPageData"
import { useCategoryPageSeo } from "~/composables/category/useCategoryPageSeo"
import { useScrollToListStart } from "~/composables/shared/useScrollToListStart"

definePageMeta({ layout: "default" })

const route = useRoute()

const productsStartRef = useTemplateRef<HTMLElement>("productsStartRef")
const mobileFilterTitleId = "mobile-filter-title"
const isFilterDrawerOpen = ref<boolean>(false)
// The filter panel is defined once and rendered in both the desktop sidebar and the mobile drawer.
const [DefineFiltersPanel, FiltersPanel] = createReusableTemplate()

const { category, isAllProductsPage, bannerImage, childCategoryLinks, categoryPath, pageHeading, basePageDescription, breadcrumbItems } =
    await useCategoryPageData()
const {
    products,
    totalCount,
    loading,
    errorMessage,
    regionUnavailable,
    facets,
    priceBounds,
    sortOption,
    sortOptions,
    selectedChildCategoryIds,
    selectedCollectionIds,
    selectedTypeIds,
    selectedTagIds,
    selectedPrice,
    inStockOnly,
    currentPage,
    totalPages,
    offset,
    isPageOutOfRange,
    activeFilterCount,
    activeFilterChips,
    childCategoryFacets,
    hasFacetedQuery,
    paginationLabel,
    countLabel,
    statusText,
    pageHref,
    retry,
    clearAllFilters,
    removeFilterChip
} = await useCategoryListing({ category, isAllProductsPage })

// A page past the last one (an old or hand-edited ?page=) is a 404, as on the blog and special offers.
// Later in-page navigation to such a page shows the not-found content below instead.
if (isPageOutOfRange.value) {
    throw createError({ statusCode: 404, statusMessage: "Page not found", fatal: true })
}

useCategoryPageSeo({
    pageHeading,
    basePageDescription,
    categoryPath,
    hasFacetedQuery,
    currentPage,
    totalPages,
    totalCount,
    products,
    offset
})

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
                v-model:selected-child-category-ids="selectedChildCategoryIds"
                v-model:selected-collection-ids="selectedCollectionIds"
                v-model:selected-type-ids="selectedTypeIds"
                v-model:selected-tag-ids="selectedTagIds"
                v-model:price="selectedPrice"
                v-model:in-stock-only="inStockOnly"
                :child-category-facets="childCategoryFacets"
                :facets="facets"
                :price-bounds="priceBounds"
            />
        </DefineFiltersPanel>

        <div class="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8">
            <CategoryPageHeader
                :breadcrumb-items="breadcrumbItems"
                :title="pageHeading"
                :description="basePageDescription"
                :image="bannerImage"
                :child-links="childCategoryLinks"
            />

            <div class="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start lg:gap-8">
                <!-- Not sticky: a long filter list scrolls with the page instead of being cut off at the viewport. -->
                <aside class="hidden lg:block" aria-labelledby="desktop-filter-title">
                    <h2 id="desktop-filter-title" class="flex min-h-12 items-center border-b border-slate-200 text-base font-bold text-slate-950">Filters</h2>
                    <FiltersPanel />
                </aside>

                <div ref="productsStartRef" class="min-w-0 scroll-mt-44">
                    <ListingToolbar v-model:sort="sortOption" :status-text="statusText" :sort-options="sortOptions">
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

                    <template v-if="products.length">
                        <AppPagination class="mt-10" label="Category pagination" :current-page="currentPage" :total-pages="totalPages" :page-href="pageHref" />
                        <p class="mt-3 text-center text-sm text-slate-500">{{ paginationLabel }}</p>
                    </template>
                </div>
            </div>
        </div>

        <BaseModal
            v-model="isFilterDrawerOpen"
            :title-id="mobileFilterTitleId"
            :show-close-button="false"
            mobile-mode="drawer"
        >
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
                    <button type="button" class="ui-btn-primary" @click="close">Show {{ countLabel }}</button>
                </div>
            </template>
        </BaseModal>
    </div>
</template>
