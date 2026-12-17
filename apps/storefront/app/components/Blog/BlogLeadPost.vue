<script setup lang="ts">
import type { BlogPostSummary } from "~~/shared/blog"


import BlogMeta from "~/components/Blog/BlogMeta.vue"
import BlogThumbnail from "~/components/Blog/BlogThumbnail.vue"
import BaseBadge from "~/components/Shared/BaseBadge.vue"
import { blogPostPath } from "~~/shared/blog"

// The newest post on the first page of a listing: image beside a larger headline.
const { article, priority = false } = defineProps<{
    article: BlogPostSummary
    priority?: boolean
}>()

const articleHref = computed<string>(() => blogPostPath(article.slug))
</script>

<template>
    <article
        class="group relative grid overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:shadow-card sm:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]"
    >
        <div class="aspect-3/2 overflow-hidden bg-slate-100 sm:aspect-auto sm:min-h-64">
            <BlogThumbnail
                :src="article.thumbnail"
                :alt="article.title"
                decorative
                :label="article.category?.name"
                sizes="xs:100vw sm:50vw lg:440px"
                :width="900"
                :height="600"
                :priority="priority"
            />
        </div>

        <div class="flex flex-col gap-3 p-5 sm:p-6">
            <p class="flex flex-wrap items-center gap-2">
                <BaseBadge>{{ $t("blog.latest") }}</BaseBadge>
                <span v-if="article.category" class="ui-eyebrow">
                    {{ article.category.name }}
                </span>
            </p>
            <h2 class="text-xl leading-tight font-bold tracking-tight text-pretty text-ink-primary group-hover:text-accent-900 sm:text-2xl">
                <NuxtLinkLocale
                    :to="articleHref"
                    class="after:absolute after:inset-0 focus-visible:outline-hidden after:focus-visible:rounded-2xl after:focus-visible:ring-2 after:focus-visible:ring-focus"
                >
                    {{ article.title }}
                </NuxtLinkLocale>
            </h2>
            <p v-if="article.excerpt" class="line-clamp-3 text-sm leading-6 text-ink-muted sm:text-base sm:leading-7">{{ article.excerpt }}</p>
            <BlogMeta class="mt-auto" :published-at="article.publishedAt" :reading-minutes="article.readingMinutes" :author="article.author" />
        </div>
    </article>
</template>
