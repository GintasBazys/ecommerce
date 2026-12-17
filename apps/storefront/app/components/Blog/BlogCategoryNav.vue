<script setup lang="ts">
import type { BlogCategory } from "~~/shared/blog"

import { BLOG_PATH, blogCategoryPath } from "~~/shared/blog"

const { t } = useI18n()

// Crawlable category tabs: each is a real link to the category's own listing page.
const { categories, activeSlug = null } = defineProps<{
    categories: BlogCategory[]
    activeSlug?: string | null
}>()

type CategoryNavItem = {
    key: string
    label: string
    to: string
    active: boolean
    count: number | null
}

const items = computed<CategoryNavItem[]>(() => [
    { key: "all", label: t("blog.allArticles"), to: BLOG_PATH, active: !activeSlug, count: null },
    ...categories
        .filter((category) => category.postCount > 0 || category.slug === activeSlug)
        .map((category) => ({
            key: category.id,
            label: category.name,
            to: blogCategoryPath(category.slug),
            active: category.slug === activeSlug,
            count: category.postCount
        }))
])
</script>

<template>
    <nav
        :aria-label="$t('blog.categories')"
        class="-mx-4 overflow-x-auto px-4 shadow-[inset_0_-1px_0_var(--color-slate-200)] sm:mx-0 sm:px-0"
    >
        <ul class="flex min-w-max gap-6">
            <li v-for="item in items" :key="item.key">
                <NuxtLinkLocale
                    :to="item.to"
                    :aria-current="item.active ? 'page' : undefined"
                    class="inline-flex min-h-11 items-center gap-1.5 border-b-2 text-sm font-semibold whitespace-nowrap transition focus-visible:text-accent-900 focus-visible:outline-hidden"
                    :class="item.active ? 'border-accent-600 text-ink-primary' : 'border-transparent text-ink-subtle hover:border-slate-300 hover:text-ink-primary'"
                >
                    {{ item.label }}
                    <span v-if="item.count" class="rounded-full bg-slate-100 px-1.5 text-xs font-medium text-ink-subtle">{{ item.count }}</span>
                </NuxtLinkLocale>
            </li>
        </ul>
    </nav>
</template>
