import type { BlogPostsResponse } from "~~/shared/blog"

import { createBlogCategoryMap, fetchBlogCategories, fetchBlogPostSummaries } from "#server/utils/blog"
import { customerError } from "#server/utils/errors"
import { resolveLocalizedHandle } from "#server/utils/localized-handles"
import { PUBLIC_CONTENT_CACHE_CONTROL, toUpstreamError } from "#server/utils/medusa-proxy"
import { parsePositiveInteger } from "#server/utils/query"

const MAX_LIMIT = 50

// Published posts. `category` is a category slug in any language (unknown slugs are a 404); the answer then
// carries the category's slug in every language.
export default defineEventHandler(async (event): Promise<BlogPostsResponse> => {
    const query = getQuery(event)
    const limit = Math.min(parsePositiveInteger(query.limit, 12), MAX_LIMIT)
    const offset = parsePositiveInteger(query.offset, 0)
    const categorySlug = typeof query.category === "string" ? query.category.trim() : ""

    try {
        // Categories resolve the slug filter and are attached to each post.
        const [categories, resolvedCategory] = await Promise.all([
            fetchBlogCategories(event),
            categorySlug ? resolveLocalizedHandle(event, "blog_category", categorySlug) : null
        ])
        const selectedCategory = resolvedCategory ? categories.find((category) => category.id === resolvedCategory.entityId) : undefined

        if (categorySlug && !selectedCategory) {
            throw customerError(404, "api.blog.categoryNotFound")
        }

        const { posts, count } = await fetchBlogPostSummaries(
            event,
            { limit, offset, categoryId: selectedCategory?.id },
            createBlogCategoryMap(categories)
        )

        setHeader(event, "Cache-Control", PUBLIC_CONTENT_CACHE_CONTROL)

        return { posts, count, limit, offset, ...(resolvedCategory ? { categoryHandles: resolvedCategory.handles } : {}) }
    } catch (error: unknown) {
        setHeader(event, "Cache-Control", "no-store")
        throw toUpstreamError(error, "Failed to fetch blog posts")
    }
})
