import type { BlogPostsResponse } from "~~/shared/blog"

import { createBlogCategoryMap, fetchBlogCategories, normalizeBlogPostSummary, type StoreBlogPostsResponse } from "#server/utils/blog"
import { getQueryLocale } from "#server/utils/locale"
import { fetchMedusaJson, PUBLIC_CONTENT_CACHE_CONTROL, toUpstreamError } from "#server/utils/medusa-proxy"
import { parsePositiveInteger } from "#server/utils/query"

const MAX_LIMIT = 50

// Published posts for a locale. `category` is a category slug (unknown slugs are a 404),
// `exclude` leaves one post id out for "keep reading" lists.
export default defineEventHandler(async (event): Promise<BlogPostsResponse> => {
    const query = getQuery(event)
    const locale = getQueryLocale(event)
    const limit = Math.min(parsePositiveInteger(query.limit, 12), MAX_LIMIT)
    const offset = parsePositiveInteger(query.offset, 0)
    const categorySlug = typeof query.category === "string" ? query.category.trim() : ""
    const excludeId = typeof query.exclude === "string" ? query.exclude.trim() : ""

    try {
        // Categories resolve the slug filter and are attached to each post.
        const categories = await fetchBlogCategories(event, locale)
        const selectedCategory = categorySlug ? categories.find((category) => category.slug === categorySlug) : undefined

        if (categorySlug && !selectedCategory) {
            throw createError({ statusCode: 404, statusMessage: "Blog category not found" })
        }

        const searchParams = new URLSearchParams({ limit: String(limit), offset: String(offset), locale })

        if (selectedCategory) {
            searchParams.set("category_id", selectedCategory.id)
        }

        if (excludeId) {
            searchParams.set("exclude_id", excludeId)
        }

        const payload = await fetchMedusaJson<StoreBlogPostsResponse>(event, `/store/blog/posts?${searchParams.toString()}`, {
            method: "GET"
        })
        const categoryMap = createBlogCategoryMap(categories)

        setHeader(event, "Cache-Control", PUBLIC_CONTENT_CACHE_CONTROL)

        return {
            posts: (payload.posts || [])
                .map((post) => normalizeBlogPostSummary(post, categoryMap))
                .filter((post) => post !== null),
            count: payload.count ?? 0,
            limit: payload.limit ?? limit,
            offset: payload.offset ?? offset
        }
    } catch (error: unknown) {
        setHeader(event, "Cache-Control", "no-store")
        throw toUpstreamError(error, "Failed to fetch blog posts")
    }
})
