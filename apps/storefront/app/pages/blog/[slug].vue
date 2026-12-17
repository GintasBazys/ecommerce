<script setup lang="ts">
import type { BreadcrumbItem } from "~/types/breadcrumbs"
import type { BlogPost, BlogPostResponse, BlogPostSummary } from "~~/shared/blog"

import BlogMeta from "~/components/Blog/BlogMeta.vue"
import BlogPostRow from "~/components/Blog/BlogPostRow.vue"
import BlogThumbnail from "~/components/Blog/BlogThumbnail.vue"
import BlogToc from "~/components/Blog/BlogToc.vue"
import AppBreadcrumbs from "~/components/Shared/AppBreadcrumbs.vue"
import { useLocalizedRouteSlug } from "~/composables/shared/useLocalizedRouteSlug"
import { useMedusaLocale } from "~/composables/shared/useMedusaLocale"
import {
    createBreadcrumbSchema,
    normalizeSchemaDate,
    type SchemaNode,
    useSiteIdentity,
    useStructuredData
} from "~/composables/shared/useStructuredData"
import { ALL_PRODUCTS_URL_HANDLE } from "~/utils/consts"
import { formatDate } from "~/utils/formatDate"
import { routeParamString } from "~/utils/routeParams"
import { BLOG_PATH, blogCategoryPath, blogPostPath } from "~~/shared/blog"

const { t } = useI18n()

// The table of contents is only worth showing for longer articles.
const MIN_TOC_ITEMS = 3

const route = useRoute()
const { siteName, organizationId, absoluteUrl, pageUrl } = useSiteIdentity()

const slug = computed<string>(() => routeParamString(route.params.slug))

const locale = useMedusaLocale()
const { data: postResponse, error: postError } = await useFetch<BlogPostResponse>(() => `/api/blog/posts/${encodeURIComponent(slug.value)}`, {
    key: computed(() => `blog-post-${locale}-${slug.value}`),
    query: { locale }
})

const post = computed<BlogPost | null>(() => postResponse.value?.post ?? null)

if (!post.value) {
    const upstreamDown = postError.value && postError.value.statusCode !== 404
    throw createError({
        statusCode: upstreamDown ? 503 : 404,
        statusMessage: upstreamDown ? "Blog is temporarily unavailable" : "Blog post not found",
        fatal: true
    })
}

useLocalizedRouteSlug(() => postResponse.value?.handles, "slug")

// "Keep reading": the same category first, then the newest posts. The post route picks them.
const relatedPosts = computed<BlogPostSummary[]>(() => postResponse.value?.related ?? [])
const showToc = computed<boolean>(() => (post.value?.toc.length ?? 0) >= MIN_TOC_ITEMS)

const articlePath = computed<string>(() => blogPostPath(slug.value))
const articleUrl = computed<string>(() => pageUrl(articlePath.value))
const categoryPath = computed<string | null>(() =>
    post.value?.category ? blogCategoryPath(post.value.category.slug) : null
)

// "Updated" only when the post changed at least a day after it was published.
const updatedAt = computed<string | null>(() => {
    const published = post.value?.publishedAt ? Date.parse(post.value.publishedAt) : Number.NaN
    const updated = post.value?.updatedAt ? Date.parse(post.value.updatedAt) : Number.NaN

    return Number.isFinite(published) && Number.isFinite(updated) && updated - published > 86_400_000 ? (post.value?.updatedAt ?? null) : null
})

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
    { label: t("nav.home"), to: "/" },
    { label: "Blog", to: BLOG_PATH },
    ...(post.value?.category && categoryPath.value ? [{ label: post.value.category.name, to: categoryPath.value }] : []),
    { label: post.value?.title ?? "Article" }
])

const metaTitle = computed<string>(() => `${post.value?.title ?? t("blog.article")} | ${siteName.value}`)
const metaDescription = computed<string>(() => post.value?.excerpt || t("blog.metaDescription", { title: post.value?.title ?? t("blog.article"), site: siteName.value }))
const imageUrl = computed<string | undefined>(() => (post.value?.thumbnail ? absoluteUrl(post.value.thumbnail) : undefined))

useSeoMeta({
    title: metaTitle,
    description: metaDescription,
    ogTitle: computed(() => post.value?.title),
    ogDescription: metaDescription,
    ogType: "article",
    ogUrl: articleUrl,
    ogImage: imageUrl,
    articlePublishedTime: computed(() => post.value?.publishedAt ?? undefined),
    articleModifiedTime: computed(() => post.value?.updatedAt ?? undefined),
    articleSection: computed(() => post.value?.category?.name),
    articleAuthor: computed(() => (post.value?.author ? [post.value.author] : undefined)),
    twitterCard: "summary_large_image",
    robots: "index,follow"
})

useHead(() => ({
    link: [{ rel: "canonical", href: articleUrl.value }]
}))

const articleSchema = computed<SchemaNode | null>(() => {
    if (!post.value) {
        return null
    }

    return {
        "@type": "BlogPosting",
        "@id": `${articleUrl.value}#article`,
        headline: post.value.title,
        description: post.value.excerpt || undefined,
        url: articleUrl.value,
        mainEntityOfPage: articleUrl.value,
        image: imageUrl.value ? [imageUrl.value] : undefined,
        datePublished: normalizeSchemaDate(post.value.publishedAt),
        dateModified: normalizeSchemaDate(post.value.updatedAt || post.value.publishedAt),
        inLanguage: "en",
        articleSection: post.value.category?.name,
        wordCount: post.value.wordCount || undefined,
        author: post.value.author ? { "@type": "Person", name: post.value.author } : { "@id": organizationId.value },
        publisher: { "@id": organizationId.value },
        isPartOf: { "@id": `${pageUrl(BLOG_PATH)}#blog` }
    }
})

const breadcrumbSchema = computed<SchemaNode>(() =>
    createBreadcrumbSchema(
        breadcrumbItems.value.map((item) => ({ name: item.label, path: item.to ?? articlePath.value })),
        pageUrl
    )
)

useStructuredData(() => [articleSchema.value, breadcrumbSchema.value], "blog-post-structured-data")
</script>

<template>
    <div v-if="post" class="bg-surface-soft pb-16">
        <article class="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8">
            <AppBreadcrumbs :items="breadcrumbItems" class="mb-6" />

            <header class="mb-8 max-w-3xl">
                <NuxtLinkLocale
                    v-if="post.category && categoryPath"
                    :to="categoryPath"
                    class="ui-eyebrow text-label-sm mb-3 inline-flex hover:text-accent-900 hover:underline"
                >
                    {{ post.category.name }}
                </NuxtLinkLocale>
                <h1 class="text-3xl leading-tight font-bold tracking-tight text-balance text-ink-primary sm:text-4xl lg:text-5xl">
                    {{ post.title }}
                </h1>
                <p v-if="post.excerpt" class="mt-4 text-lg leading-8 text-ink-muted">{{ post.excerpt }}</p>

                <div class="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4">
                    <span
                        v-if="post.author"
                        class="flex size-9 items-center justify-center rounded-full bg-accent-100 text-sm font-bold text-accent-900"
                        aria-hidden="true"
                    >
                        {{ post.author.charAt(0) }}
                    </span>
                    <div class="grid gap-0.5">
                        <span v-if="post.author" class="text-sm font-semibold text-ink-primary">{{ post.author }}</span>
                        <BlogMeta :published-at="post.publishedAt" :reading-minutes="post.readingMinutes" />
                    </div>
                    <span v-if="updatedAt" class="text-xs text-ink-subtle">
                        <i18n-t keypath="blog.updated" scope="global"><template #date><time :datetime="updatedAt">{{ formatDate(updatedAt) }}</time></template></i18n-t>
                    </span>
                </div>
            </header>

            <div v-if="post.thumbnail" class="mb-10 aspect-3/2 overflow-hidden rounded-2xl bg-slate-100 sm:aspect-2/1 lg:aspect-5/2">
                <BlogThumbnail
                    :src="post.thumbnail"
                    :alt="post.title"
                    sizes="xs:100vw lg:1216px"
                    :width="1600"
                    :height="800"
                    priority
                />
            </div>

            <div class="grid gap-10 lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-16">
                <div class="min-w-0">
                    <BlogToc v-if="showToc" :items="post.toc" variant="inline" />

                    <!-- eslint-disable vue/no-v-html -->
                    <!-- Blog HTML is sanitized by the backend blog workflows on every save; sanitizeBlogHtml adds a best-effort second pass on tags. -->
                    <div v-if="post.html" class="richtext max-w-measure" v-html="post.html"></div>
                    <!-- eslint-enable vue/no-v-html -->
                    <p v-else class="text-sm text-ink-muted">{{ $t("blog.noContent") }}</p>

                    <footer class="mt-10 flex max-w-measure flex-wrap items-center gap-3 border-t border-slate-200 pt-6 text-sm">
                        <template v-if="post.category && categoryPath">
                            <span class="text-ink-subtle">{{ $t("blog.filedUnder") }}</span>
                            <NuxtLinkLocale
                                :to="categoryPath"
                                class="rounded-full border border-accent-200 bg-accent-50 px-3 py-1 font-semibold text-accent-900 hover:border-accent-300"
                            >
                                {{ post.category.name }}
                            </NuxtLinkLocale>
                        </template>
                        <NuxtLinkLocale :to="BLOG_PATH" class="ml-auto font-semibold text-ink-secondary hover:text-accent-900">
                            <span aria-hidden="true">←</span> {{ $t("blog.allArticles") }}
                        </NuxtLinkLocale>
                    </footer>
                </div>

                <aside class="hidden lg:block" :aria-label="$t('blog.tools')">
                    <div class="sticky top-6 grid gap-6">
                        <BlogToc v-if="showToc" :items="post.toc" variant="rail" />

                        <div class="rounded-2xl border border-accent-200 bg-accent-50 p-5">
                            <p class="text-base font-bold text-ink-primary">{{ $t("blog.shopTitle") }}</p>
                            <p class="mt-1 text-sm leading-6 text-ink-muted">{{ $t("blog.shopText") }}</p>
                            <NuxtLinkLocale :to="ALL_PRODUCTS_URL_HANDLE" class="ui-btn-primary mt-4 w-full">{{ $t("search.browse") }}</NuxtLinkLocale>
                        </div>
                    </div>
                </aside>
            </div>
        </article>

        <section v-if="relatedPosts.length" class="mx-auto mt-14 w-full max-w-7xl px-4 sm:px-6" aria-labelledby="blog-related-heading">
            <div class="mb-4 flex items-end justify-between gap-4 border-t border-slate-200 pt-8">
                <h2 id="blog-related-heading" class="text-xl font-bold tracking-tight text-ink-primary sm:text-2xl">{{ $t("blog.keepReading") }}</h2>
                <NuxtLinkLocale :to="BLOG_PATH" class="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-accent-900 hover:underline">
                    {{ $t("blog.allArticles") }} <span aria-hidden="true">→</span>
                </NuxtLinkLocale>
            </div>
            <ul class="grid gap-6 md:grid-cols-3" role="list">
                <li v-for="related in relatedPosts" :key="related.id">
                    <BlogPostRow :article="related" size="sm" />
                </li>
            </ul>
        </section>
    </div>
</template>
