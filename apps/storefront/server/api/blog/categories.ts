import { BLOG_CACHE_CONTROL, fetchBlogCategories, getBlogLocale } from "#server/utils/blog-api"
import { toUpstreamError } from "#server/utils/medusa-proxy"

// Active blog categories for a locale, in admin order, with published post counts.
export default defineEventHandler(async (event) => {
    const locale = getBlogLocale(getQuery(event).locale)

    try {
        const categories = await fetchBlogCategories(event, locale)
        setHeader(event, "Cache-Control", BLOG_CACHE_CONTROL)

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
