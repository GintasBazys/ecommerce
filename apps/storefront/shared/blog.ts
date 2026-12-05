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
}

export type BlogCategoriesResponse = {
    categories: BlogCategory[]
    count: number
    limit: number
    offset: number
}
