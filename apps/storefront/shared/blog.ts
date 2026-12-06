// The storefront blog contract: what the Nuxt blog API routes return and the app renders,
// plus the canonical (default-locale) blog paths. Localize paths with localizePath.

export const BLOG_PATH = "/blog"

export function blogPostPath(slug: string): string {
    return `${BLOG_PATH}/${slug}`
}

export function blogCategoryPath(slug: string): string {
    return `${BLOG_PATH}/category/${slug}`
}

export type BlogCategory = {
    id: string
    name: string
    slug: string
    description: string | null
    postCount: number
    // Written once for every locale (no locale set), so it is served under each locale's blog URL.
    sharedAcrossLocales: boolean
}

export type BlogPostSummary = {
    id: string
    title: string
    slug: string
    excerpt: string | null
    thumbnail: string | null
    publishedAt: string | null
    author: string | null
    category: BlogCategory | null
    readingMinutes: number
    wordCount: number
    createdAt: string | null
    updatedAt: string | null
    // Written once for every locale (no locale set), so it is served under each locale's blog URL.
    sharedAcrossLocales: boolean
}

export type BlogTocItem = {
    id: string
    text: string
}

export type BlogPost = BlogPostSummary & {
    html: string
    toc: BlogTocItem[]
}

export type BlogPostsResponse = {
    posts: BlogPostSummary[]
    count: number
    limit: number
    offset: number
}

export type BlogPostResponse = {
    post: BlogPost
    // Up to three other posts to read next: the same category first, then the newest.
    related: BlogPostSummary[]
}

export type BlogCategoriesResponse = {
    categories: BlogCategory[]
    count: number
    limit: number
    offset: number
}
