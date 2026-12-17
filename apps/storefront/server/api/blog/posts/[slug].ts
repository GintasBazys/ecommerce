import type { BlogPostResponse } from "~~/shared/blog"

import { createBlogCategoryMap, fetchBlogCategories, fetchRelatedBlogPosts, normalizeBlogPost, type StoreBlogPostResponse } from "#server/utils/blog"
import { customerError } from "#server/utils/errors"
import { resolveLocalizedHandle } from "#server/utils/localized-handles"
import { fetchMedusaJson, PUBLIC_CONTENT_CACHE_CONTROL, toUpstreamError } from "#server/utils/medusa-proxy"

const RELATED_COUNT = 3

// One published post, by its slug in any language, with its "keep reading" posts and its slug in every language.
export default defineEventHandler(async (event): Promise<BlogPostResponse> => {
    const slug = getRouterParam(event, "slug")?.trim()

    if (!slug) {
        throw customerError(400, "api.blog.postNotFound")
    }

    try {
        const resolved = await resolveLocalizedHandle(event, "blog_post", slug)

        if (!resolved) {
            throw customerError(404, "api.blog.postNotFound")
        }

        const [categories, payload] = await Promise.all([
            fetchBlogCategories(event),
            fetchMedusaJson<StoreBlogPostResponse>(event, `/store/blog/posts/${encodeURIComponent(resolved.ownHandle)}`, {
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

        return { post, related, handles: resolved.handles }
    } catch (error: unknown) {
        setHeader(event, "Cache-Control", "no-store")
        throw toUpstreamError(error, "Failed to fetch blog post")
    }
})
