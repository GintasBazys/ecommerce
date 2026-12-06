import type { BlogPostResponse } from "~~/shared/blog"

import { createBlogCategoryMap, fetchBlogCategories, fetchRelatedBlogPosts, normalizeBlogPost, type StoreBlogPostResponse } from "#server/utils/blog"
import { getQueryLocale } from "#server/utils/locale"
import { fetchMedusaJson, PUBLIC_CONTENT_CACHE_CONTROL, toUpstreamError } from "#server/utils/medusa-proxy"

const RELATED_COUNT = 3

// One published post in the given locale, with its "keep reading" posts; a post written for another locale is a 404.
export default defineEventHandler(async (event): Promise<BlogPostResponse> => {
    const slug = getRouterParam(event, "slug")?.trim()
    const locale = getQueryLocale(event)

    if (!slug) {
        throw createError({ statusCode: 400, statusMessage: "slug is required" })
    }

    try {
        const [categories, payload] = await Promise.all([
            fetchBlogCategories(event, locale),
            fetchMedusaJson<StoreBlogPostResponse>(event, `/store/blog/posts/${encodeURIComponent(slug)}?locale=${locale}`, {
                method: "GET"
            })
        ])

        const categoryMap = createBlogCategoryMap(categories)
        const post = payload.post ? normalizeBlogPost(payload.post, categoryMap) : null

        if (!post) {
            throw createError({ statusCode: 404, statusMessage: "Blog post not found" })
        }

        const related = await fetchRelatedBlogPosts(event, post, locale, categoryMap, RELATED_COUNT)

        setHeader(event, "Cache-Control", PUBLIC_CONTENT_CACHE_CONTROL)

        return { post, related }
    } catch (error: unknown) {
        setHeader(event, "Cache-Control", "no-store")
        throw toUpstreamError(error, "Failed to fetch blog post")
    }
})
