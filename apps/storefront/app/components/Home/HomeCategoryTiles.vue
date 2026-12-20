<script setup lang="ts">
import type { NavigationCategory } from "~/types/navigation"

import CategoryBubble from "~/components/Shared/CategoryBubble.vue"
import SectionHeading from "~/components/Shared/SectionHeading.vue"
import { getTopLevelCategories } from "~/utils/categories"
import { allProductsPath, categoryPagePath } from "~/utils/consts"

const MAX_TILES = 16

const { categories } = storeToRefs(useProductStore())
const headingId = useId()

const topLevelCategories = computed<NavigationCategory[]>(() => getTopLevelCategories(categories.value).slice(0, MAX_TILES))
</script>

<template>
    <section v-if="topLevelCategories.length" class="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 lg:pt-8" :aria-labelledby="headingId">
        <SectionHeading :id="headingId" :title="$t('header.shopByCategory')" :link-to="allProductsPath()" :link-label="$t('nav.allProducts')" />
        <ul class="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-8 lg:overflow-visible lg:px-0">
            <li v-for="category in topLevelCategories" :key="category.id" class="w-24 shrink-0 lg:w-auto">
                <CategoryBubble :to="categoryPagePath(category.handle)" :name="category.name" :image-url="category.imageUrl" />
            </li>
        </ul>
    </section>
</template>
