import type { BlogCategoriesResponse } from "~~/shared/blog"

import { fetchBlogCategories } from "#server/utils/blog"
import { getQueryLocale } from "#server/utils/locale"
import { PUBLIC_CONTENT_CACHE_CONTROL, toUpstreamError } from "#server/utils/medusa-proxy"

// Active blog categories for a locale, in admin order, with published post counts.
export default defineEventHandler(async (event): Promise<BlogCategoriesResponse> => {
    const locale = getQueryLocale(event)

    try {
        const categories = await fetchBlogCategories(event, locale)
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
