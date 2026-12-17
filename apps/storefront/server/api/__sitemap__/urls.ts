import type { HttpTypes, ProductCategoryDTO } from "@medusajs/types"
import type { H3Event } from "h3"

import { fetchBlogCategories, type StoreBlogPostsResponse } from "#server/utils/blog"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import { fetchAllStoreProducts } from "#server/utils/products"
import { PAGES } from "~~/i18n/pages"
import { languageOf } from "~~/shared/locales"
import { ALL_PRODUCTS_HANDLES, BASE_HANDLE_LOCALE } from "~~/shared/localized-handles"

type SitemapProduct = Pick<HttpTypes.StoreProduct, "id" | "handle" | "updated_at">
type SitemapCategory = Pick<ProductCategoryDTO, "id" | "handle" | "updated_at">

type SitemapAlternative = { hreflang: string, href: string }

type SitemapEntry = {
    loc: string
    lastmod?: string
    alternatives?: SitemapAlternative[]
}

// A record in both languages: its handle in each, keyed by id. Products, categories and blog posts can have
// a Lithuanian handle of their own (Medusa's localized-handle module), so their /lt URLs are built here rather
// than by the sitemap module, which would reuse the English handle.
type LocalizedRecord = { id: string, en: string, lt: string, lastmod?: string }

const LT_LOCALE = languageOf("lt")

function toLastmod(value: string | Date | null | undefined): string | undefined {
    if (!value) {
        return undefined
    }

    return value instanceof Date ? value.toISOString() : value
}

// A dynamic page's path in each language: "product/[id]" with handle "x" is "/product/x" and "/lt/preke/x".
function localizedPaths(pageKey: string, param: string, record: LocalizedRecord): { en: string, lt: string } {
    const page = PAGES[pageKey]
    const placeholder = `[${param}]`

    return {
        en: `/${pageKey.replace(placeholder, record.en)}`,
        lt: `/lt${(page?.lt ?? `/${pageKey}`).replace(placeholder, record.lt)}`
    }
}

// Two entries, one per language, each naming the other as its alternate and English as x-default.
function localizedEntries(pageKey: string, param: string, records: LocalizedRecord[]): SitemapEntry[] {
    return records.flatMap((record) => {
        const { en, lt } = localizedPaths(pageKey, param, record)
        const alternatives: SitemapAlternative[] = [
            { hreflang: BASE_HANDLE_LOCALE, href: en },
            { hreflang: LT_LOCALE, href: lt },
            { hreflang: "x-default", href: en }
        ]

        return [
            { loc: en, lastmod: record.lastmod, alternatives },
            { loc: lt, lastmod: record.lastmod, alternatives }
        ]
    })
}

// Pairs the English and Lithuanian lists of the same records by id.
function pairById<T extends { id?: string | null }>(
    english: T[],
    lithuanian: T[],
    handleOf: (item: T) => string | null | undefined,
    lastmodOf: (item: T) => string | undefined
): LocalizedRecord[] {
    const lithuanianHandles = new Map(lithuanian.map((item) => [item.id, handleOf(item)]))

    return english.flatMap((item) => {
        const en = handleOf(item)

        if (!item.id || !en) {
            return []
        }

        return [{ id: item.id, en, lt: lithuanianHandles.get(item.id) || en, lastmod: lastmodOf(item) }]
    })
}

async function fetchBlogPosts(event: H3Event, locale: string) {
    const fetchPage = (offset: number) =>
        fetchMedusaJson<StoreBlogPostsResponse>(event, `/store/blog/posts?limit=100&offset=${offset}&locale=${locale}`, {
            method: "GET"
        })
    const firstPage = await fetchPage(0)

    const posts = Array.isArray(firstPage.posts) ? [...firstPage.posts] : []
    const count = Number(firstPage.count ?? posts.length)

    for (let offset = posts.length; offset < count; offset += 100) {
        const page = await fetchPage(offset)

        if (!Array.isArray(page.posts) || !page.posts.length) {
            break
        }

        posts.push(...page.posts)
    }

    return posts
}

// Published posts and the categories that have any.
async function fetchBlogEntries(event: H3Event): Promise<SitemapEntry[]> {
    const [posts, ltPosts, categories, ltCategories] = await Promise.all([
        fetchBlogPosts(event, BASE_HANDLE_LOCALE),
        fetchBlogPosts(event, LT_LOCALE),
        fetchBlogCategories(event, BASE_HANDLE_LOCALE),
        fetchBlogCategories(event, LT_LOCALE)
    ])

    const postRecords = pairById(
        posts,
        ltPosts,
        (post) => post.slug,
        (post) => toLastmod(post.updated_at ?? post.published_at ?? post.created_at)
    )
    const categoryRecords = pairById(
        categories.filter((category) => category.postCount > 0),
        ltCategories,
        (category) => category.slug,
        () => undefined
    )

    return [...localizedEntries("blog/[slug]", "slug", postRecords), ...localizedEntries("blog/category/[slug]", "slug", categoryRecords)]
}

function fetchProducts(event: H3Event, locale: string) {
    return fetchAllStoreProducts<SitemapProduct>(event, new URLSearchParams({ fields: "id,handle,updated_at", order: "handle", locale }))
}

function fetchCategories(event: H3Event, locale: string) {
    return fetchMedusaJson<{ product_categories: SitemapCategory[] }>(
        event,
        `/store/product-categories?fields=id,handle,updated_at&limit=500&offset=0&locale=${locale}`,
        { method: "GET" }
    )
}

export default defineSitemapEventHandler(async (event) => {
    const [products, ltProducts, categories, ltCategories, blogEntries] = await Promise.all([
        fetchProducts(event, BASE_HANDLE_LOCALE),
        fetchProducts(event, LT_LOCALE),
        fetchCategories(event, BASE_HANDLE_LOCALE),
        fetchCategories(event, LT_LOCALE),
        fetchBlogEntries(event)
    ])

    const productRecords = pairById(products.products, ltProducts.products, (product) => product.handle, (product) => toLastmod(product.updated_at))
    const categoryRecords = pairById(
        categories.product_categories || [],
        ltCategories.product_categories || [],
        (category) => category.handle,
        (category) => toLastmod(category.updated_at)
    )

    // The all-products listing is a storefront page, not a Medusa category, with its own handle per language.
    const allProducts: LocalizedRecord = { id: "all-products", en: ALL_PRODUCTS_HANDLES[BASE_HANDLE_LOCALE], lt: ALL_PRODUCTS_HANDLES[LT_LOCALE] }
    const entries: SitemapEntry[] = [
        ...localizedEntries("category/[slug]", "slug", [allProducts]),
        ...localizedEntries("category/[slug]", "slug", categoryRecords),
        ...localizedEntries("product/[id]", "id", productRecords),
        ...blogEntries
    ]

    const dedupedEntries = new Map<string, SitemapEntry>()

    for (const entry of entries) {
        dedupedEntries.set(entry.loc, entry)
    }

    return [...dedupedEntries.values()]
})
