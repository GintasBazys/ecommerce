<script setup lang="ts">
import type { BlogPostSummary } from "~/types/blog"

import BlogMeta from "~/components/Blog/BlogMeta.vue"
import BlogThumbnail from "~/components/Blog/BlogThumbnail.vue"
import { BLOG_HANDLE } from "~/utils/consts"

// A compact media row: thumbnail beside category, title, optional excerpt and meta.
// The title link is stretched over the whole row, so the row is one link and one tab stop.
const {
    article,
    size = "md",
    headingLevel = "h3",
    showExcerpt = true
} = defineProps<{
    article: BlogPostSummary
    size?: "sm" | "md"
    headingLevel?: "h2" | "h3"
    showExcerpt?: boolean
}>()

const { localizedPath } = useLocalizedPath()
const articleHref = computed<string>(() => localizedPath(`${BLOG_HANDLE}/${article.slug}`))
</script>

<template>
    <article class="group relative flex items-start gap-4">
        <div
            class="shrink-0 overflow-hidden rounded-xl bg-slate-100"
            :class="size === 'sm' ? 'size-20' : 'aspect-4/3 w-28 sm:w-40'"
        >
            <BlogThumbnail
                :src="article.thumbnail"
                :alt="article.title"
                :label="article.category?.name"
                :sizes="size === 'sm' ? '80px' : '112px sm:160px'"
                :width="size === 'sm' ? 160 : 320"
                :height="size === 'sm' ? 160 : 240"
            />
        </div>

        <div class="grid min-w-0 gap-1">
            <p v-if="article.category" class="text-label-xs tracking-label-tight font-bold text-amber-800 uppercase">
                {{ article.category.name }}
            </p>
            <component
                :is="headingLevel"
                class="font-semibold text-pretty text-slate-950 group-hover:text-amber-900"
                :class="size === 'sm' ? 'line-clamp-2 text-sm leading-5' : 'line-clamp-2 text-base leading-6 sm:text-lg'"
            >
                <NuxtLink
                    :to="articleHref"
                    class="rounded-sm after:absolute after:inset-0 focus-visible:outline-hidden after:focus-visible:rounded-xl after:focus-visible:ring-2 after:focus-visible:ring-amber-300"
                >
                    {{ article.title }}
                </NuxtLink>
            </component>
            <p v-if="showExcerpt && size === 'md' && article.excerpt" class="line-clamp-2 hidden text-sm leading-6 text-slate-600 sm:block">
                {{ article.excerpt }}
            </p>
            <BlogMeta :published-at="article.publishedAt" :reading-minutes="article.readingMinutes" />
        </div>
    </article>
</template>
