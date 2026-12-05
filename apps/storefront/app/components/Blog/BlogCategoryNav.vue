<script setup lang="ts">
import type { BlogCategory } from "~~/shared/blog"

import { BLOG_PATH, blogCategoryPath } from "~~/shared/blog"

// Crawlable category tabs: each is a real link to the category's own listing page.
const { categories, activeSlug = null } = defineProps<{
    categories: BlogCategory[]
    activeSlug?: string | null
}>()

const { localizedPath } = useLocalizedPath()

type CategoryNavItem = {
    key: string
    label: string
    to: string
    active: boolean
    count: number | null
}

const items = computed<CategoryNavItem[]>(() => [
    { key: "all", label: "All articles", to: localizedPath(BLOG_PATH), active: !activeSlug, count: null },
    ...categories
        .filter((category) => category.postCount > 0 || category.slug === activeSlug)
        .map((category) => ({
            key: category.id,
            label: category.name,
            to: localizedPath(blogCategoryPath(category.slug)),
            active: category.slug === activeSlug,
            count: category.postCount
        }))
])
</script>

<template>
    <nav aria-label="Blog categories" class="-mx-4 overflow-x-auto border-b border-slate-200 px-4 sm:mx-0 sm:px-0">
        <ul class="flex min-w-max gap-6">
            <li v-for="item in items" :key="item.key">
                <NuxtLink
                    :to="item.to"
                    :aria-current="item.active ? 'page' : undefined"
                    class="-mb-px inline-flex min-h-11 items-center gap-1.5 border-b-2 text-sm font-semibold whitespace-nowrap transition focus-visible:text-amber-900 focus-visible:outline-hidden"
                    :class="item.active ? 'border-amber-600 text-slate-950' : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-900'"
                >
                    {{ item.label }}
                    <span v-if="item.count" class="rounded-full bg-slate-100 px-1.5 text-xs font-medium text-slate-500">{{ item.count }}</span>
                </NuxtLink>
            </li>
        </ul>
    </nav>
</template>
