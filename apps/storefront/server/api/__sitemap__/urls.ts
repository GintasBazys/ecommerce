import type { StoreBlogCategoriesResponse, StoreBlogPostsResponse } from "#server/utils/blog"
import type { HttpTypes, ProductCategoryDTO } from "@medusajs/types"
import type { H3Event } from "h3"

import { expandLocalizedPaths, localizePath, SUPPORTED_LOCALES, type AppLocale } from "#server/utils/locale"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import { fetchAllStoreProducts } from "#server/utils/products"

type SitemapProduct = Pick<HttpTypes.StoreProduct, "handle" | "updated_at">
type SitemapCategory = Pick<ProductCategoryDTO, "handle" | "updated_at">

type SitemapEntry = {
    loc: string
    lastmod?: string
}

function toLastmod(value: string | Date | null | undefined): string | undefined {
    if (!value) {
        return undefined
    }

    return value instanceof Date ? value.toISOString() : value
}

function withLocalizedEntries(entries: SitemapEntry[]): SitemapEntry[] {
    return entries.flatMap((entry) => expandLocalizedPaths(entry.loc).map((loc) => ({ ...entry, loc })))
}

async function fetchBlogPosts(event: H3Event, locale: AppLocale) {
    const firstPage = await fetchMedusaJson<StoreBlogPostsResponse>(event, `/store/blog/posts?limit=100&offset=0&locale=${locale}`, {
        method: "GET"
    })

    const posts = Array.isArray(firstPage.posts) ? [...firstPage.posts] : []
    const count = Number(firstPage.count ?? posts.length)

    for (let offset = posts.length; offset < count; offset += 100) {
        const page = await fetchMedusaJson<StoreBlogPostsResponse>(event, `/store/blog/posts?limit=100&offset=${offset}&locale=${locale}`, {
            method: "GET"
        })

        if (!Array.isArray(page.posts) || !page.posts.length) {
            break
        }

        posts.push(...page.posts)
    }

    return posts
}

// Blog posts and categories are written per locale, so each is listed only under its own locale's URL.
async function fetchBlogEntries(event: H3Event): Promise<SitemapEntry[]> {
    const perLocale = await Promise.all(
        SUPPORTED_LOCALES.map(async (locale) => {
            const [posts, categoriesPayload] = await Promise.all([
                fetchBlogPosts(event, locale),
                fetchMedusaJson<StoreBlogCategoriesResponse>(event, `/store/blog/categories?limit=100&offset=0&locale=${locale}`, {
                    method: "GET"
                })
            ])

            const postEntries = posts
                .filter((post) => typeof post?.slug === "string" && post.slug.length > 0)
                .map((post) => ({
                    loc: localizePath(`/blog/${post.slug}`, locale),
                    lastmod: toLastmod(post.updated_at ?? post.published_at ?? post.created_at)
                }))

            const categoryEntries = (categoriesPayload.categories || [])
                .filter((category) => typeof category?.slug === "string" && category.slug.length > 0 && Number(category.post_count) > 0)
                .map((category) => ({ loc: localizePath(`/blog/category/${category.slug}`, locale) }))

            return [...postEntries, ...categoryEntries]
        })
    )

    return perLocale.flat()
}

export default defineSitemapEventHandler(async (event) => {
    const searchParams = new URLSearchParams({
        fields: "handle,updated_at",
        order: "handle"
    })

    const [{ products }, { product_categories }, blogEntries] = await Promise.all([
        fetchAllStoreProducts<SitemapProduct>(event, searchParams),
        fetchMedusaJson<{ product_categories: SitemapCategory[] }>(
            event,
            "/store/product-categories?fields=handle,updated_at&limit=500&offset=0",
            {
                method: "GET"
            }
        ),
        fetchBlogEntries(event)
    ])

    const productEntries: SitemapEntry[] = products
        .filter((product): product is SitemapProduct & { handle: string } => product.handle.length > 0)
        .map((product) => ({
            loc: `/product/${product.handle}`,
            lastmod: toLastmod(product.updated_at)
        }))

    const categoryEntries: SitemapEntry[] = (product_categories || [])
        .filter((category): category is SitemapCategory & { handle: string } => category.handle.length > 0)
        .map((category) => ({
            loc: `/category/${category.handle}`,
            lastmod: toLastmod(category.updated_at)
        }))

    const entries: SitemapEntry[] = [
        ...withLocalizedEntries([{ loc: "/category/all-products" }, ...categoryEntries, ...productEntries]),
        ...blogEntries
    ]

    const dedupedEntries = new Map<string, SitemapEntry>()

    for (const entry of entries) {
        dedupedEntries.set(entry.loc, entry)
    }

    return [...dedupedEntries.values()]
})
