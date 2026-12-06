import type { H3Event } from "h3"
import type { BlogCategory, BlogPost, BlogPostSummary, BlogTocItem } from "~~/shared/blog"
import type { AppLocale } from "~~/shared/route-slugs"

import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import { toPlainText } from "~~/shared/plainText"

type StoreBlogPost = {
    id?: string | null
    title?: string | null
    slug?: string | null
    excerpt?: string | null
    content_html?: string | null
    thumbnail?: string | null
    published_at?: string | null
    author_name?: string | null
    category_id?: string | null
    reading_minutes?: number | null
    word_count?: number | null
    created_at?: string | null
    updated_at?: string | null
    locale?: string | null
}

type StoreBlogCategory = {
    id?: string | null
    name?: string | null
    slug?: string | null
    description?: string | null
    post_count?: number | null
    locale?: string | null
}

export type StoreBlogPostsResponse = {
    posts?: StoreBlogPost[]
    count?: number
    limit?: number
    offset?: number
}

export type StoreBlogPostResponse = {
    post?: StoreBlogPost | null
}

export type StoreBlogCategoriesResponse = {
    categories?: StoreBlogCategory[]
    count?: number
    limit?: number
    offset?: number
}

function cleanText(value: unknown) {
    if (typeof value !== "string") {
        return null
    }

    const normalizedValue = value.trim()
    return normalizedValue ? normalizedValue : null
}

// Best-effort second pass for admin-authored HTML rendered with v-html. The real allowlist sanitizer runs in
// the backend blog workflows on every save; this only strips the most common dangerous patterns. Attribute
// patterns run inside opening tags only, so article text such as "style = bold" or an escaped code sample
// is left alone.
export function sanitizeBlogHtml(value: unknown): string {
    const html = cleanText(value)

    if (!html) {
        return ""
    }

    return html
        .replace(/<\s*(script|style|iframe|object|embed|form|input|button|textarea|select)[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
        .replace(/<\s*(script|style|iframe|object|embed|form|input|button|textarea|select)\b[^>]*\/?>/gi, "")
        .replace(/<[a-z][^>]*>/gi, (tag) =>
            tag
                .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
                .replace(/\s+(href|src)\s*=\s*(["'])\s*javascript:[\s\S]*?\2/gi, "")
                .replace(/\s+style\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
        )
}

function toCount(value: unknown) {
    const count = Number(value)
    return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0
}

// "Šventinių dovanų gidas" -> "sventiniu-dovanu-gidas"
export function slugifyHeading(value: string) {
    return value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
}

// Gives every <h2> a stable id (keeping one the author set) and lists them for the table of contents.
export function addHeadingAnchors(html: string): { html: string; toc: BlogTocItem[] } {
    const toc: BlogTocItem[] = []
    const usedIds = new Set<string>()

    const anchoredHtml = html.replace(/<h2\b([^>]*)>([\s\S]*?)<\/h2>/gi, (match, attributes: string, inner: string) => {
        const text = toPlainText(inner)

        if (!text) {
            return match
        }

        const existingId = /\sid\s*=\s*["']([^"']+)["']/i.exec(attributes)?.[1]
        const baseId = existingId || slugifyHeading(text) || "section"
        let id = baseId

        for (let suffix = 2; usedIds.has(id); suffix += 1) {
            id = `${baseId}-${suffix}`
        }

        usedIds.add(id)
        toc.push({ id, text })

        const cleanAttributes = attributes.replace(/\sid\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
        return `<h2${cleanAttributes} id="${id}">${inner}</h2>`
    })

    return { html: anchoredHtml, toc }
}

function normalizeDate(value: unknown) {
    const normalizedValue = cleanText(value)
    if (!normalizedValue) {
        return null
    }

    const date = new Date(normalizedValue)
    return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

export function normalizeBlogCategory(rawCategory: StoreBlogCategory): BlogCategory | null {
    const id = cleanText(rawCategory.id)
    const name = cleanText(rawCategory.name)
    const slug = cleanText(rawCategory.slug)

    if (!id || !name || !slug) {
        return null
    }

    return {
        id,
        name,
        slug,
        description: cleanText(rawCategory.description),
        postCount: toCount(rawCategory.post_count),
        sharedAcrossLocales: rawCategory.locale === null
    }
}

// Active categories of a locale in admin order; one page of 100 covers every category the blog has.
export async function fetchBlogCategories(event: H3Event, locale: AppLocale): Promise<BlogCategory[]> {
    const payload = await fetchMedusaJson<StoreBlogCategoriesResponse>(
        event,
        `/store/blog/categories?limit=100&offset=0&locale=${locale}`,
        { method: "GET" }
    )

    return (payload.categories || []).map(normalizeBlogCategory).filter((category) => category !== null)
}

export function createBlogCategoryMap(categories: BlogCategory[]) {
    return new Map(categories.map((category) => [category.id, category]))
}

type BlogPostListQuery = {
    locale: AppLocale
    limit: number
    offset?: number
    categoryId?: string
    excludeId?: string
}

// One page of published posts from the backend, as summaries with their categories attached.
export async function fetchBlogPostSummaries(
    event: H3Event,
    { locale, limit, offset = 0, categoryId, excludeId }: BlogPostListQuery,
    categoryMap: Map<string, BlogCategory>
): Promise<{ posts: BlogPostSummary[]; count: number }> {
    const searchParams = new URLSearchParams({ limit: String(limit), offset: String(offset), locale })

    if (categoryId) {
        searchParams.set("category_id", categoryId)
    }

    if (excludeId) {
        searchParams.set("exclude_id", excludeId)
    }

    const payload = await fetchMedusaJson<StoreBlogPostsResponse>(event, `/store/blog/posts?${searchParams.toString()}`, { method: "GET" })

    return {
        posts: (payload.posts || []).map((post) => normalizeBlogPostSummary(post, categoryMap)).filter((post) => post !== null),
        count: payload.count ?? 0
    }
}

// "Keep reading" for an article: posts from its category first, then the newest, never the article itself.
export async function fetchRelatedBlogPosts(
    event: H3Event,
    post: BlogPost,
    locale: AppLocale,
    categoryMap: Map<string, BlogCategory>,
    count: number
): Promise<BlogPostSummary[]> {
    const [sameCategory, latest] = await Promise.all([
        post.category
            ? fetchBlogPostSummaries(event, { locale, limit: count, categoryId: post.category.id, excludeId: post.id }, categoryMap)
            : { posts: [] },
        fetchBlogPostSummaries(event, { locale, limit: count * 2, excludeId: post.id }, categoryMap)
    ])
    const seen = new Set(sameCategory.posts.map((item) => item.id))

    return [...sameCategory.posts, ...latest.posts.filter((item) => !seen.has(item.id))].slice(0, count)
}

export function normalizeBlogPostSummary(
    rawPost: StoreBlogPost,
    categoryMap: Map<string, BlogCategory>
): BlogPostSummary | null {
    const id = cleanText(rawPost.id)
    const slug = cleanText(rawPost.slug)

    if (!id || !slug) {
        return null
    }

    const title = cleanText(rawPost.title) || "Untitled article"
    const categoryId = cleanText(rawPost.category_id)

    return {
        id,
        title,
        slug,
        excerpt: cleanText(rawPost.excerpt),
        thumbnail: cleanText(rawPost.thumbnail),
        publishedAt: normalizeDate(rawPost.published_at) || normalizeDate(rawPost.created_at),
        author: cleanText(rawPost.author_name),
        category: categoryId ? categoryMap.get(categoryId) || null : null,
        readingMinutes: Math.max(1, toCount(rawPost.reading_minutes)),
        wordCount: toCount(rawPost.word_count),
        createdAt: normalizeDate(rawPost.created_at),
        updatedAt: normalizeDate(rawPost.updated_at),
        sharedAcrossLocales: rawPost.locale === null
    }
}

export function normalizeBlogPost(rawPost: StoreBlogPost, categoryMap: Map<string, BlogCategory>): BlogPost | null {
    const summary = normalizeBlogPostSummary(rawPost, categoryMap)

    if (!summary) {
        return null
    }

    const { html, toc } = addHeadingAnchors(sanitizeBlogHtml(rawPost.content_html))

    return {
        ...summary,
        html,
        toc
    }
}
