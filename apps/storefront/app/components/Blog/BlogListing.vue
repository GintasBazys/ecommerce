<script setup lang="ts">
import type { BreadcrumbItem } from "~/types/breadcrumbs"
import type { BlogCategoriesResponse, BlogCategory, BlogPostSummary, BlogPostsResponse } from "~~/shared/blog"

import BlogCategoryNav from "~/components/Blog/BlogCategoryNav.vue"
import BlogLeadPost from "~/components/Blog/BlogLeadPost.vue"
import BlogPostRow from "~/components/Blog/BlogPostRow.vue"
import AppBreadcrumbs from "~/components/Shared/AppBreadcrumbs.vue"
import AppPagination from "~/components/Shared/AppPagination.vue"
import PageHeader from "~/components/Shared/PageHeader.vue"
import { useLocalizedRouteSlug } from "~/composables/shared/useLocalizedRouteSlug"
import { useMedusaLocale } from "~/composables/shared/useMedusaLocale"
import { useScrollToListStart } from "~/composables/shared/useScrollToListStart"
import { createBreadcrumbSchema, type SchemaNode, useSiteIdentity, useStructuredData } from "~/composables/shared/useStructuredData"
import { parsePageQuery } from "~/utils/pagination"
import { BLOG_PATH, blogCategoryPath, blogPostPath } from "~~/shared/blog"

const { t } = useI18n()

// The blog index and the per-category listings: one newest post up front with three more beside it
// on the first page, then compact rows. Pagination uses ?page=N on a self-canonical URL.
const { categorySlug = null } = defineProps<{
    categorySlug?: string | null
}>()

const PAGE_SIZE = 12
const SIDE_POSTS = 3

const route = useRoute()
const locale = useMedusaLocale()
const { siteName, absoluteUrl, pageUrl } = useSiteIdentity()

const currentPage = computed<number>(() => parsePageQuery(route.query.page))
const listStart = useTemplateRef<HTMLElement>("listStart")
useScrollToListStart(listStart, [currentPage])
const offset = computed<number>(() => (currentPage.value - 1) * PAGE_SIZE)

// Categories (for the tabs and heading) and the page of posts load in parallel.
const [{ data: categoriesData }, { data: postsData, error }] = await Promise.all([
    useFetch<BlogCategoriesResponse>("/api/blog/categories", {
        key: `blog-categories-${locale}`,
        query: { locale }
    }),
    useFetch<BlogPostsResponse>("/api/blog/posts", {
        key: computed(() => `blog-posts-${locale}-${categorySlug ?? "all"}-${currentPage.value}`),
        query: computed(() => ({
            locale,
            limit: PAGE_SIZE,
            offset: offset.value,
            category: categorySlug || undefined
        }))
    })
])

// On the first load an upstream failure is a 503, as on the post page, so crawlers retry instead of seeing
// an empty, noindexed listing. Later in-page navigation shows the inline error below instead.
if (error.value) {
    const notFound = error.value.statusCode === 404
    throw createError({
        statusCode: notFound ? 404 : 503,
        statusMessage: notFound ? "Blog category not found" : "Blog is temporarily unavailable",
        fatal: true
    })
}

// A category page stays on the category's slug in the page's language.
if (categorySlug) {
    useLocalizedRouteSlug(() => postsData.value?.categoryHandles, "slug")
}

const categories = computed<BlogCategory[]>(() => categoriesData.value?.categories ?? [])
const activeCategory = computed<BlogCategory | null>(() => categories.value.find((category) => category.slug === categorySlug) ?? null)
const posts = computed<BlogPostSummary[]>(() => postsData.value?.posts ?? [])
const totalCount = computed<number>(() => postsData.value?.count ?? 0)
const totalPages = computed<number>(() => Math.max(1, Math.ceil(totalCount.value / PAGE_SIZE)))

// A page past the end is not a real page.
if (currentPage.value > totalPages.value) {
    throw createError({ statusCode: 404, statusMessage: "Page not found", fatal: true })
}

const showFeatured = computed<boolean>(() => currentPage.value === 1 && posts.value.length > 0)
const leadPost = computed<BlogPostSummary | null>(() => (showFeatured.value ? (posts.value[0] ?? null) : null))
const sidePosts = computed<BlogPostSummary[]>(() => (showFeatured.value ? posts.value.slice(1, 1 + SIDE_POSTS) : []))
const listPosts = computed<BlogPostSummary[]>(() => (showFeatured.value ? posts.value.slice(1 + SIDE_POSTS) : posts.value))

const listingPath = computed<string>(() =>
    categorySlug ? blogCategoryPath(categorySlug) : BLOG_PATH
)

function pageHref(page: number): string {
    return page > 1 ? `${listingPath.value}?page=${page}` : listingPath.value
}

// Every page is its own canonical URL.
const canonicalPath = computed<string>(() => pageHref(currentPage.value))

const heading = computed<string>(() => activeCategory.value?.name ?? t("nav.blog"))
const intro = computed<string>(
    () => activeCategory.value?.description ?? t("blog.intro")
)
const metaTitle = computed<string>(() => {
    const title = activeCategory.value ? `${activeCategory.value.name} - ${t("nav.blog")}` : t("nav.blog")
    return `${currentPage.value > 1 ? t("seo.pagedTitle", { title, page: currentPage.value }) : title} | ${siteName.value}`
})
const metaDescription = computed<string>(() =>
    currentPage.value > 1 ? t("seo.pagedDescription", { description: intro.value, page: currentPage.value, total: totalPages.value }) : intro.value
)
const ogImage = computed<string | undefined>(() => {
    const image = posts.value.find((post) => post.thumbnail)?.thumbnail
    return image ? absoluteUrl(image) : undefined
})

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
    { label: t("nav.home"), to: "/" },
    ...(activeCategory.value
        ? [{ label: "Blog", to: BLOG_PATH }, { label: activeCategory.value.name }]
        : [{ label: "Blog" }])
])

useSeoMeta({
    title: metaTitle,
    description: metaDescription,
    ogTitle: metaTitle,
    ogDescription: metaDescription,
    ogType: "website",
    ogUrl: computed(() => pageUrl(canonicalPath.value)),
    ogImage,
    twitterCard: "summary_large_image",
    // An empty category has nothing to rank, and the sitemap leaves it out too.
    robots: computed(() => (totalCount.value === 0 ? "noindex,follow" : "index,follow"))
})

useHead(() => ({
    link: [{ rel: "canonical", href: pageUrl(canonicalPath.value) }]
}))

const listingSchema = computed<SchemaNode>(() => {
    const url = pageUrl(canonicalPath.value)
    const itemList: SchemaNode | undefined = posts.value.length
        ? {
              "@type": "ItemList",
              numberOfItems: totalCount.value,
              itemListElement: posts.value.map((post, index) => ({
                  "@type": "ListItem",
                  position: offset.value + index + 1,
                  url: pageUrl(blogPostPath(post.slug)),
                  name: post.title
              }))
          }
        : undefined

    return activeCategory.value
        ? {
              "@type": "CollectionPage",
              "@id": `${url}#collection`,
              name: activeCategory.value.name,
              description: metaDescription.value,
              url,
              inLanguage: "en",
              isPartOf: { "@id": `${pageUrl(BLOG_PATH)}#blog` },
              mainEntity: itemList
          }
        : {
              "@type": "Blog",
              "@id": `${pageUrl(BLOG_PATH)}#blog`,
              name: `${siteName.value} ${t("nav.blog")}`,
              description: metaDescription.value,
              url,
              inLanguage: "en",
              mainEntity: itemList
          }
})

const breadcrumbSchema = computed<SchemaNode>(() =>
    createBreadcrumbSchema(
        [
            { name: t("nav.home"), path: "/" },
            { name: "Blog", path: BLOG_PATH },
            ...(activeCategory.value ? [{ name: activeCategory.value.name, path: listingPath.value }] : [])
        ],
        pageUrl
    )
)

useStructuredData(() => [listingSchema.value, breadcrumbSchema.value], "blog-listing-structured-data")
</script>

<template>
    <div class="bg-surface-soft pb-16">
        <div class="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8">
            <AppBreadcrumbs :items="breadcrumbItems" class="mb-5" />

            <PageHeader :title="heading" :intro="intro" :page="currentPage" />

            <!-- scroll-mt clears the fixed site header (about 160px) when scrolling back to the list. -->
            <div ref="listStart" class="mb-6 scroll-mt-44 sm:mb-8">
                <BlogCategoryNav :categories="categories" :active-slug="categorySlug" />
            </div>

            <div v-if="error" class="rounded-2xl border border-slate-200 bg-white p-6 text-center text-ink-muted" role="alert">
                {{ $t("blog.loadError") }}
            </div>

            <div v-else-if="!posts.length" class="rounded-2xl border border-slate-200 bg-white p-6 text-center text-ink-muted">
                {{ $t("blog.empty") }}
                <NuxtLinkLocale v-if="categorySlug" :to="BLOG_PATH" class="font-semibold text-accent-900 hover:underline">{{ $t("blog.seeAll") }}</NuxtLinkLocale>
            </div>

            <template v-else>
                <section
                    v-if="leadPost"
                    class="mb-10 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-8"
                    :aria-label="$t('blog.latestArticles')"
                >
                    <BlogLeadPost :article="leadPost" priority />

                    <ul v-if="sidePosts.length" class="grid content-start divide-y divide-slate-200" role="list">
                        <li v-for="post in sidePosts" :key="post.id" class="py-4 first:pt-0 last:pb-0">
                            <BlogPostRow :article="post" size="sm" heading-level="h2" />
                        </li>
                    </ul>
                </section>

                <section v-if="listPosts.length" :aria-labelledby="showFeatured ? 'blog-more-heading' : undefined">
                    <h2 v-if="showFeatured" id="blog-more-heading" class="mb-4 text-xl font-bold tracking-tight text-ink-primary sm:text-2xl">
                        {{ $t("blog.more") }}
                    </h2>
                    <ul class="grid gap-x-10 md:grid-cols-2" role="list">
                        <li v-for="post in listPosts" :key="post.id" class="border-t border-slate-200 py-5">
                            <BlogPostRow :article="post" :heading-level="showFeatured ? 'h3' : 'h2'" />
                        </li>
                    </ul>
                </section>

                <AppPagination :label="$t('blog.pagination')" class="mt-10" :page="currentPage" :total-pages="totalPages" :page-href="pageHref" />
            </template>
        </div>
    </div>
</template>
