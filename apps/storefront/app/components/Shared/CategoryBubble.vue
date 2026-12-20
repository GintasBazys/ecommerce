<script setup lang="ts">
import type { NavigationCategory } from "~/types/navigation"

import CategoryImage from "~/components/Shared/CategoryImage.vue"
import { categoryPagePath } from "~/utils/consts"

// A category as a round image over its name, linking to the category page: the home page's category tiles
// and the parent and subcategory links on a category page. `back` marks the link up to the parent category.
const { category, back = false } = defineProps<{
    category: NavigationCategory
    back?: boolean
}>()
</script>

<template>
    <NuxtLinkLocale
        :to="categoryPagePath(category.handle)"
        :aria-label="back ? $t('listing.backToCategory', { category: category.name }) : undefined"
        class="group flex flex-col items-center gap-2 rounded-2xl p-1 text-center focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
    >
        <span
            class="relative block aspect-square w-full overflow-hidden rounded-full bg-slate-100 text-2xl ring-1 ring-slate-200 transition group-hover:ring-2 group-hover:ring-accent-400"
        >
            <CategoryImage :name="category.name" :image-url="category.imageUrl" :size="200" sizes="96px lg:140px" />
            <span v-if="back" class="absolute inset-0 flex items-center justify-center bg-slate-950/45 text-white" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="h-7 w-7">
                    <path d="M15 18l-6-6 6-6" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
            </span>
        </span>
        <span class="line-clamp-2 text-sm leading-5 font-semibold text-slate-800 group-hover:text-accent-900">{{ category.name }}</span>
    </NuxtLinkLocale>
</template>
