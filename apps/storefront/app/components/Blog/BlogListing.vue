<script setup lang="ts">
import type { BreadcrumbItem } from "~/types/breadcrumbs"
import type { BlogCategoriesResponse, BlogCategory, BlogPostSummary, BlogPostsResponse } from "~~/shared/blog"

import BlogCategoryNav from "~/components/Blog/BlogCategoryNav.vue"
import BlogLeadPost from "~/components/Blog/BlogLeadPost.vue"
import BlogPostRow from "~/components/Blog/BlogPostRow.vue"
import AppBreadcrumbs from "~/components/Shared/AppBreadcrumbs.vue"
import AppPagination from "~/components/Shared/AppPagination.vue"
import { createBreadcrumbSchema, type SchemaNode, useSiteIdentity, useStructuredData } from "~/composables/shared/useStructuredData"
import { createLocalizedAlternateLinks, type HeadLink } from "~/utils/locale"
import { parsePageQuery } from "~/utils/pagination"
import { BLOG_PATH, blogCategoryPath, blogPostPath } from "~~/shared/blog"

// The blog index and the per-category listings: one newest post up front with three more beside it
// on the first page, then compact rows. Pagination uses ?page=N on a self-canonical URL.
const { categorySlug = null } = defineProps<{
    categorySlug?: string | null
}>()

const PAGE_SIZE = 12
const SIDE_POSTS = 3

const route = useRoute()
const { siteName, absoluteUrl } = useSiteIdentity()
const { currentLocale, localizedPath } = useLocalizedPath()

const currentPage = computed<number>(() => parsePageQuery(route.query.page))
const listStart = useTemplateRef<HTMLElement>("listStart")

// Changing page keeps the scroll position by default; bring the reader back to the top of the list,
// as the category product listing does.
watch(currentPage, async (page, previousPage) => {
    if (!import.meta.client || page === previousPage) {
        return
    }

    await nextTick()
    listStart.value?.scrollIntoView({ behavior: "smooth", block: "start" })
})
const offset = computed<number>(() => (currentPage.value - 1) * PAGE_SIZE)

// Categories (for the tabs and heading) and the page of posts load in parallel.
const [{ data: categoriesData }, { data: postsData, error }] = await Promise.all([
    useFetch<BlogCategoriesResponse>("/api/blog/categories", {
        key: computed(() => `blog-categories-${currentLocale.value}`),
        query: computed(() => ({ locale: currentLocale.value }))
    }),
    useFetch<BlogPostsResponse>("/api/blog/posts", {
        key: computed(() => `blog-posts-${currentLocale.value}-${categorySlug ?? "all"}-${currentPage.value}`),
        query: computed(() => ({
            locale: currentLocale.value,
            limit: PAGE_SIZE,
            offset: offset.value,
            category: categorySlug || undefined
        }))
    })
])

if (error.value?.statusCode === 404) {
    throw createError({ statusCode: 404, statusMessage: "Blog category not found", fatal: true })
}

const categories = computed<BlogCategory[]>(() => categoriesData.value?.categories ?? [])
const activeCategory = computed<BlogCategory | null>(() => categories.value.find((category) => category.slug === categorySlug) ?? null)
const posts = computed<BlogPostSummary[]>(() => postsData.value?.posts ?? [])
const totalCount = computed<number>(() => postsData.value?.count ?? 0)
const totalPages = computed<number>(() => Math.max(1, Math.ceil(totalCount.value / PAGE_SIZE)))

// A page past the end is not a real page.
if (!error.value && currentPage.value > totalPages.value) {
    throw createError({ statusCode: 404, statusMessage: "Page not found", fatal: true })
}

const showFeatured = computed<boolean>(() => currentPage.value === 1 && posts.value.length > 0)
const leadPost = computed<BlogPostSummary | null>(() => (showFeatured.value ? (posts.value[0] ?? null) : null))
const sidePosts = computed<BlogPostSummary[]>(() => (showFeatured.value ? posts.value.slice(1, 1 + SIDE_POSTS) : []))
const listPosts = computed<BlogPostSummary[]>(() => (showFeatured.value ? posts.value.slice(1 + SIDE_POSTS) : posts.value))

const blogPath = computed<string>(() => localizedPath(BLOG_PATH))
const listingPath = computed<string>(() =>
    categorySlug ? localizedPath(blogCategoryPath(categorySlug)) : blogPath.value
)

function pageHref(page: number): string {
    return page > 1 ? `${listingPath.value}?page=${page}` : listingPath.value
}

// Every page is its own canonical URL.
const canonicalPath = computed<string>(() => pageHref(currentPage.value))

const heading = computed<string>(() => activeCategory.value?.name ?? "Blog")
const intro = computed<string>(
    () => activeCategory.value?.description ?? "Style guides, care tips, gift ideas and news from the store."
)
const pageSuffix = computed<string>(() => (currentPage.value > 1 ? ` - Page ${currentPage.value}` : ""))
const metaTitle = computed<string>(() =>
    activeCategory.value
        ? `${activeCategory.value.name} - Blog${pageSuffix.value} | ${siteName.value}`
        : `Blog${pageSuffix.value} | ${siteName.value}`
)
const metaDescription = computed<string>(() =>
    currentPage.value > 1 ? `${intro.value} Page ${currentPage.value} of ${totalPages.value}.` : intro.value
)
const ogImage = computed<string | undefined>(() => {
    const image = posts.value.find((post) => post.thumbnail)?.thumbnail
    return image ? absoluteUrl(image) : undefined
})

const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
    { label: "Home", to: localizedPath("/") },
    ...(activeCategory.value
        ? [{ label: "Blog", to: blogPath.value }, { label: activeCategory.value.name }]
        : [{ label: "Blog" }])
])

useSeoMeta({
    title: metaTitle,
    description: metaDescription,
    ogTitle: metaTitle,
    ogDescription: metaDescription,
    ogType: "website",
    ogUrl: computed(() => absoluteUrl(canonicalPath.value)),
    ogImage,
    twitterCard: "summary_large_image",
    robots: "index,follow"
})

useHead(() => {
    const links: HeadLink[] = [{ rel: "canonical", href: absoluteUrl(canonicalPath.value) }]

    // Categories are written per locale, so only the blog index has a counterpart in every language.
    if (!categorySlug && currentPage.value === 1) {
        links.push(...createLocalizedAlternateLinks(blogPath.value, absoluteUrl))
    }

    return { link: links }
})

const listingSchema = computed<SchemaNode>(() => {
    const url = absoluteUrl(canonicalPath.value)
    const itemList: SchemaNode | undefined = posts.value.length
        ? {
              "@type": "ItemList",
              numberOfItems: totalCount.value,
              itemListElement: posts.value.map((post, index) => ({
                  "@type": "ListItem",
                  position: offset.value + index + 1,
                  url: absoluteUrl(localizedPath(blogPostPath(post.slug))),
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
              inLanguage: currentLocale.value,
              isPartOf: { "@id": `${absoluteUrl(blogPath.value)}#blog` },
              mainEntity: itemList
          }
        : {
              "@type": "Blog",
              "@id": `${absoluteUrl(blogPath.value)}#blog`,
              name: `${siteName.value} Blog`,
              description: metaDescription.value,
              url,
              inLanguage: currentLocale.value,
              mainEntity: itemList
          }
})

const breadcrumbSchema = computed<SchemaNode>(() =>
    createBreadcrumbSchema(
        [
            { name: "Home", path: localizedPath("/") },
            { name: "Blog", path: blogPath.value },
            ...(activeCategory.value ? [{ name: activeCategory.value.name, path: listingPath.value }] : [])
        ],
        absoluteUrl
    )
)

useStructuredData(() => [listingSchema.value, breadcrumbSchema.value], "blog-listing-structured-data")
</script>

<template>
    <div class="bg-slate-50 pb-16">
        <div class="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8">
            <AppBreadcrumbs :items="breadcrumbItems" class="mb-5" />

            <header class="mb-6 grid gap-2 sm:mb-8">
                <span class="h-1 w-10 rounded-full bg-amber-500" aria-hidden="true"></span>
                <h1 class="text-3xl leading-tight font-bold tracking-tight text-slate-950 sm:text-4xl">
                    {{ heading }}
                    <span v-if="currentPage > 1" class="text-slate-400"> · Page {{ currentPage }}</span>
                </h1>
                <p class="max-w-2xl text-base leading-7 text-slate-600">{{ intro }}</p>
            </header>

            <!-- scroll-mt clears the fixed site header (about 160px) when scrolling back to the list. -->
            <div ref="listStart" class="mb-6 scroll-mt-44 sm:mb-8">
                <BlogCategoryNav :categories="categories" :active-slug="categorySlug" />
            </div>

            <div v-if="error" class="rounded-2xl border border-slate-200 bg-white p-6 text-center text-slate-600" role="alert">
                Something went wrong while loading articles. Please try again.
            </div>

            <div v-else-if="!posts.length" class="rounded-2xl border border-slate-200 bg-white p-6 text-center text-slate-600">
                No articles here yet.
                <NuxtLink v-if="categorySlug" :to="blogPath" class="font-semibold text-amber-900 hover:underline">See all articles</NuxtLink>
            </div>

            <template v-else>
                <section
                    v-if="leadPost"
                    class="mb-10 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-8"
                    aria-label="Latest articles"
                >
                    <BlogLeadPost :article="leadPost" priority />

                    <ul v-if="sidePosts.length" class="grid content-start divide-y divide-slate-200" role="list">
                        <li v-for="post in sidePosts" :key="post.id" class="py-4 first:pt-0 last:pb-0">
                            <BlogPostRow :article="post" size="sm" heading-level="h2" />
                        </li>
                    </ul>
                </section>

                <section v-if="listPosts.length" :aria-labelledby="showFeatured ? 'blog-more-heading' : undefined">
                    <h2 v-if="showFeatured" id="blog-more-heading" class="mb-4 text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
                        More articles
                    </h2>
                    <ul class="grid gap-x-10 md:grid-cols-2" role="list">
                        <li v-for="post in listPosts" :key="post.id" class="border-t border-slate-200 py-5">
                            <BlogPostRow :article="post" :heading-level="showFeatured ? 'h3' : 'h2'" />
                        </li>
                    </ul>
                </section>

                <AppPagination label="Blog pagination" class="mt-10" :current-page="currentPage" :total-pages="totalPages" :page-href="pageHref" />
            </template>
        </div>
    </div>
</template>
