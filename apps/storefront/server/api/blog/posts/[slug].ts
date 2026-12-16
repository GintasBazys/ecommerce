import type { BlogPostResponse } from "~~/shared/blog"

import { createBlogCategoryMap, fetchBlogCategories, fetchRelatedBlogPosts, normalizeBlogPost, type StoreBlogPostResponse } from "#server/utils/blog"
import { customerError } from "#server/utils/errors"
import { fetchMedusaJson, PUBLIC_CONTENT_CACHE_CONTROL, toUpstreamError } from "#server/utils/medusa-proxy"

const RELATED_COUNT = 3

// One published post with its "keep reading" posts.
export default defineEventHandler(async (event): Promise<BlogPostResponse> => {
    const slug = getRouterParam(event, "slug")?.trim()

    if (!slug) {
        throw customerError(400, "api.blog.postNotFound")
    }

    try {
        const [categories, payload] = await Promise.all([
            fetchBlogCategories(event),
            fetchMedusaJson<StoreBlogPostResponse>(event, `/store/blog/posts/${encodeURIComponent(slug)}`, {
                method: "GET"
            })
        ])

        const categoryMap = createBlogCategoryMap(categories)
        const post = payload.post ? normalizeBlogPost(payload.post, categoryMap) : null

        if (!post) {
            throw customerError(404, "api.blog.postNotFound")
        }

        const related = await fetchRelatedBlogPosts(event, post, categoryMap, RELATED_COUNT)

        setHeader(event, "Cache-Control", PUBLIC_CONTENT_CACHE_CONTROL)

        return { post, related }
    } catch (error: unknown) {
        setHeader(event, "Cache-Control", "no-store")
        throw toUpstreamError(error, "Failed to fetch blog post")
    }
})
