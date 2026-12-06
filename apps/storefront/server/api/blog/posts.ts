import type { BlogPostsResponse } from "~~/shared/blog"

import { createBlogCategoryMap, fetchBlogCategories, fetchBlogPostSummaries } from "#server/utils/blog"
import { getQueryLocale } from "#server/utils/locale"
import { PUBLIC_CONTENT_CACHE_CONTROL, toUpstreamError } from "#server/utils/medusa-proxy"
import { parsePositiveInteger } from "#server/utils/query"

const MAX_LIMIT = 50

// Published posts for a locale. `category` is a category slug (unknown slugs are a 404).
export default defineEventHandler(async (event): Promise<BlogPostsResponse> => {
    const query = getQuery(event)
    const locale = getQueryLocale(event)
    const limit = Math.min(parsePositiveInteger(query.limit, 12), MAX_LIMIT)
    const offset = parsePositiveInteger(query.offset, 0)
    const categorySlug = typeof query.category === "string" ? query.category.trim() : ""

    try {
        // Categories resolve the slug filter and are attached to each post.
        const categories = await fetchBlogCategories(event, locale)
        const selectedCategory = categorySlug ? categories.find((category) => category.slug === categorySlug) : undefined

        if (categorySlug && !selectedCategory) {
            throw createError({ statusCode: 404, statusMessage: "Blog category not found" })
        }

        const { posts, count } = await fetchBlogPostSummaries(
            event,
            { locale, limit, offset, categoryId: selectedCategory?.id },
            createBlogCategoryMap(categories)
        )

        setHeader(event, "Cache-Control", PUBLIC_CONTENT_CACHE_CONTROL)

        return { posts, count, limit, offset }
    } catch (error: unknown) {
        setHeader(event, "Cache-Control", "no-store")
        throw toUpstreamError(error, "Failed to fetch blog posts")
    }
})
