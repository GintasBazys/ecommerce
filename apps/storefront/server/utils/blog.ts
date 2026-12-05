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
    locale?: string | null
    reading_minutes?: number | null
    word_count?: number | null
    created_at?: string | null
    updated_at?: string | null
}

type StoreBlogCategory = {
    id?: string | null
    name?: string | null
    slug?: string | null
    description?: string | null
    post_count?: number | null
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

export type NormalizedBlogCategory = {
    id: string
    name: string
    slug: string
    description: string | null
    postCount: number
}

export type NormalizedBlogPostSummary = {
    id: string
    title: string
    slug: string
    excerpt: string | null
    thumbnail: string | null
    publishedAt: string | null
    author: string | null
    category: NormalizedBlogCategory | null
    locale: string | null
    readingMinutes: number
    wordCount: number
    createdAt: string | null
    updatedAt: string | null
}

export type BlogTocItem = {
    id: string
    text: string
}

export type NormalizedBlogPost = NormalizedBlogPostSummary & {
    html: string
    toc: BlogTocItem[]
}

function cleanText(value: unknown) {
    if (typeof value !== "string") {
        return null
    }

    const normalizedValue = value.trim()
    return normalizedValue ? normalizedValue : null
}

// Defense in depth for admin-authored HTML rendered with v-html; the backend sanitizes on save as well.
export function sanitizeBlogHtml(value: unknown): string {
    const html = cleanText(value)

    if (!html) {
        return ""
    }

    return html
        .replace(/<\s*(script|style|iframe|object|embed|form|input|button|textarea|select)[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
        .replace(/<\s*(script|style|iframe|object|embed|form|input|button|textarea|select)\b[^>]*\/?>/gi, "")
        .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
        .replace(/\s+(href|src)\s*=\s*(["'])\s*javascript:[\s\S]*?\2/gi, "")
        .replace(/\s+style\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
}

function toCount(value: unknown) {
    const count = Number(value)
    return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0
}

function stripTags(value: string) {
    return value
        .replace(/<[^>]*>/g, "")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/\s+/g, " ")
        .trim()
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
        const text = stripTags(inner)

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

export function normalizeBlogCategory(rawCategory: StoreBlogCategory): NormalizedBlogCategory | null {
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
        postCount: toCount(rawCategory.post_count)
    }
}

export function createBlogCategoryMap(categories: NormalizedBlogCategory[]) {
    return new Map(categories.map((category) => [category.id, category]))
}

export function normalizeBlogPostSummary(
    rawPost: StoreBlogPost,
    categoryMap: Map<string, NormalizedBlogCategory>
): NormalizedBlogPostSummary | null {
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
        locale: cleanText(rawPost.locale),
        readingMinutes: Math.max(1, toCount(rawPost.reading_minutes)),
        wordCount: toCount(rawPost.word_count),
        createdAt: normalizeDate(rawPost.created_at),
        updatedAt: normalizeDate(rawPost.updated_at)
    }
}

export function normalizeBlogPost(rawPost: StoreBlogPost, categoryMap: Map<string, NormalizedBlogCategory>): NormalizedBlogPost | null {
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
