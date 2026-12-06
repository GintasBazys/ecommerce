import type { HttpTypes, ProductCategoryDTO } from "@medusajs/types"
import type { H3Event } from "h3"

import { fetchBlogCategories, type StoreBlogPostsResponse } from "#server/utils/blog"
import { expandLocalizedPaths, localizePath, SUPPORTED_LOCALES, type AppLocale } from "#server/utils/locale"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import { fetchAllStoreProducts } from "#server/utils/products"
import { blogCategoryPath, blogPostPath } from "~~/shared/blog"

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

// Each locale lists the posts and categories it serves: those written for it and those shared across locales.
async function fetchBlogEntries(event: H3Event): Promise<SitemapEntry[]> {
    const perLocale = await Promise.all(
        SUPPORTED_LOCALES.map(async (locale) => {
            const [posts, categories] = await Promise.all([fetchBlogPosts(event, locale), fetchBlogCategories(event, locale)])

            const postEntries = posts.flatMap((post) =>
                post.slug
                    ? [{ loc: localizePath(blogPostPath(post.slug), locale), lastmod: toLastmod(post.updated_at ?? post.published_at ?? post.created_at) }]
                    : []
            )

            const categoryEntries = categories
                .filter((category) => category.postCount > 0)
                .map((category) => ({ loc: localizePath(blogCategoryPath(category.slug), locale) }))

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
