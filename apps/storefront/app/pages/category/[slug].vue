<script setup lang="ts">
import { createReusableTemplate } from "@vueuse/core"

import CategoryFilterChips from "~/components/Category/CategoryFilterChips.vue"
import CategoryFiltersButton from "~/components/Category/CategoryFiltersButton.vue"
import CategoryFiltersDrawer from "~/components/Category/CategoryFiltersDrawer.vue"
import CategoryFiltersPanel from "~/components/Category/CategoryFiltersPanel.vue"
import CategoryPageHeader from "~/components/Category/CategoryPageHeader.vue"
import CategoryResultsGrid from "~/components/Category/CategoryResultsGrid.vue"
import AppPagination from "~/components/Shared/AppPagination.vue"
import ListingToolbar from "~/components/Shared/ListingToolbar.vue"
import NotFoundPageContent from "~/components/Shared/NotFoundPageContent.vue"
import { useCategoryListing } from "~/composables/category/useCategoryListing"
import { useCategoryPageData } from "~/composables/category/useCategoryPageData"
import { useCategoryPageSeo } from "~/composables/category/useCategoryPageSeo"
import { useLocalizedRouteSlug } from "~/composables/shared/useLocalizedRouteSlug"
import { useScrollToListStart } from "~/composables/shared/useScrollToListStart"

definePageMeta({ layout: "default" })

const route = useRoute()

const productsStartRef = useTemplateRef<HTMLElement>("productsStartRef")
const isFilterDrawerOpen = ref<boolean>(false)
// The filter panel is defined once and rendered in both the desktop sidebar and the mobile drawer.
const [DefineFiltersPanel, FiltersPanel] = createReusableTemplate()

const { category, categoryHandles, isAllProductsPage, bannerImage, parentCategory, childCategories, categoryPath, pageHeading, basePageDescription, breadcrumbItems } =
    await useCategoryPageData()
// After the data loads, so a server render opened with another language's slug answers with the redirect.
useLocalizedRouteSlug(categoryHandles, "slug")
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
} = await useCategoryListing({ category, childCategories, isAllProductsPage })

// A page past the last one (an old or hand-edited ?page=) is a 404, as on the blog and special offers.
// Later in-page navigation to such a page shows the not-found content below instead.
if (isPageOutOfRange.value) {
    throw createError({ statusCode: 404, statusMessage: "Page not found", fatal: true })
}

useCategoryPageSeo({
    breadcrumbItems,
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
</script>

<template>
    <NotFoundPageContent v-if="isPageOutOfRange" :requested-path="route.fullPath" />
    <div v-else class="bg-surface-soft pb-16">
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
                :parent-category="parentCategory"
                :child-categories="childCategories"
            />

            <div class="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start lg:gap-8">
                <!-- Not sticky: a long filter list scrolls with the page instead of being cut off at the viewport. -->
                <aside class="hidden lg:block" aria-labelledby="desktop-filter-title">
                    <h2 id="desktop-filter-title" class="flex min-h-12 items-center border-b border-slate-200 text-base font-bold text-ink-primary">{{ $t("listing.filters") }}</h2>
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
                        <AppPagination class="mt-10" :label="$t('listing.pagination')" :page="currentPage" :total-pages="totalPages" :page-href="pageHref" />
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
