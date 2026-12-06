import type { BlogCategoriesResponse } from "~~/shared/blog"

import { fetchBlogCategories } from "#server/utils/blog"
import { PUBLIC_CONTENT_CACHE_CONTROL, toUpstreamError } from "#server/utils/medusa-proxy"

// Active blog categories in admin order, with published post counts.
export default defineEventHandler(async (event): Promise<BlogCategoriesResponse> => {
    try {
        const categories = await fetchBlogCategories(event)
        setHeader(event, "Cache-Control", PUBLIC_CONTENT_CACHE_CONTROL)

        return {
            categories,
            count: categories.length,
            limit: 100,
            offset: 0
        }
    } catch (error: unknown) {
        setHeader(event, "Cache-Control", "no-store")
        throw toUpstreamError(error, "Failed to fetch blog categories")
    }
})
