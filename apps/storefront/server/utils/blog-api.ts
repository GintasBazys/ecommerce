import type { H3Event } from "h3"

import { normalizeBlogCategory, type NormalizedBlogCategory, type StoreBlogCategoriesResponse } from "#server/utils/blog"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import { DEFAULT_LOCALE, normalizeLocale, type AppLocale } from "~~/shared/route-slugs"

// Blog content is public and the same for every shopper, so a CDN may keep it briefly.
export const BLOG_CACHE_CONTROL = "public, max-age=0, s-maxage=60, stale-while-revalidate=300"

export function getBlogLocale(value: unknown): AppLocale {
    return normalizeLocale(value) ?? DEFAULT_LOCALE
}

export function parsePositiveInteger(value: unknown, fallbackValue: number) {
    const parsedValue = Number(value)

    if (!Number.isFinite(parsedValue) || parsedValue < 0) {
        return fallbackValue
    }

    return Math.floor(parsedValue)
}

export async function fetchBlogCategories(event: H3Event, locale: AppLocale): Promise<NormalizedBlogCategory[]> {
    const payload = await fetchMedusaJson<StoreBlogCategoriesResponse>(
        event,
        `/store/blog/categories?limit=100&offset=0&locale=${locale}`,
        { method: "GET" }
    )

    return (payload.categories || [])
        .map(normalizeBlogCategory)
        .filter((category): category is NormalizedBlogCategory => Boolean(category))
}
