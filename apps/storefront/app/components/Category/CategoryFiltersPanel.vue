<script setup lang="ts">
import type { CategoryPriceBounds, CategoryPriceSelection, ListingFacets, FacetItem } from "~/types/category-listing"

import CategoryFacetList from "~/components/Category/CategoryFacetList.vue"
import CategoryFilterSection from "~/components/Category/CategoryFilterSection.vue"
import CategoryPriceFilter from "~/components/Category/CategoryPriceFilter.vue"

// The filter groups, shared by the desktop sidebar and the mobile filter drawer.
defineProps<{
    childCategoryFacets: FacetItem[]
    facets: ListingFacets
    priceBounds: CategoryPriceBounds | null
}>()

const selectedChildCategoryIds = defineModel<string[]>("selectedChildCategoryIds", { default: () => [] })
const selectedCollectionIds = defineModel<string[]>("selectedCollectionIds", { default: () => [] })
const selectedTypeIds = defineModel<string[]>("selectedTypeIds", { default: () => [] })
const selectedTagIds = defineModel<string[]>("selectedTagIds", { default: () => [] })
const price = defineModel<CategoryPriceSelection>("price", { required: true })
const inStockOnly = defineModel<boolean>("inStockOnly", { default: false })
</script>

<template>
    <div>
        <CategoryFilterSection
            v-if="childCategoryFacets.length"
            :title="$t('listing.facets.category')"
        >
            <CategoryFacetList v-model:selected-ids="selectedChildCategoryIds" :items="childCategoryFacets" />
        </CategoryFilterSection>

        <CategoryFilterSection v-if="facets.types.length" :title="$t('listing.facets.type')">
            <CategoryFacetList v-model:selected-ids="selectedTypeIds" :items="facets.types" />
        </CategoryFilterSection>

        <CategoryFilterSection
            v-if="facets.collections.length"
            :title="$t('listing.facets.collection')"
        >
            <CategoryFacetList v-model:selected-ids="selectedCollectionIds" :items="facets.collections" />
        </CategoryFilterSection>

        <CategoryFilterSection v-if="facets.tags.length" :title="$t('listing.facets.tags')">
            <CategoryFacetList v-model:selected-ids="selectedTagIds" :items="facets.tags" />
        </CategoryFilterSection>

        <CategoryFilterSection v-if="priceBounds" :title="$t('listing.facets.price')">
            <CategoryPriceFilter v-model:price="price" :bounds="priceBounds" />
        </CategoryFilterSection>

        <CategoryFilterSection :title="$t('listing.facets.availability')">
            <label class="flex min-h-10 cursor-pointer items-center gap-3 px-1 text-sm text-ink-secondary hover:text-ink-primary">
                <input v-model="inStockOnly" type="checkbox" class="h-4.5 w-4.5 shrink-0 rounded border-slate-300 accent-slate-900" />
                {{ $t("listing.inStockOnly") }}
            </label>
        </CategoryFilterSection>
    </div>
</template>
