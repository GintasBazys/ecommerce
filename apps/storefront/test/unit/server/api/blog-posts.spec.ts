import { beforeEach, describe, expect, it, vi } from 'vitest'

const fetchMedusaJson = vi.fn()

vi.mock('../../../../server/utils/medusa-proxy', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../../server/utils/medusa-proxy')>()),
    fetchMedusaJson: (...args: unknown[]) => fetchMedusaJson(...args),
    toUpstreamError: (error: unknown) => error,
}))

type Handler = (event: unknown) => Promise<unknown>

const categoriesPayload = {
    categories: [{ id: 'bc_1', name: 'Style guides', slug: 'style-guides', description: null, post_count: 3 }],
}

describe('GET /api/blog/posts', () => {
    let handler: Handler
    let query: Record<string, unknown>

    beforeEach(async () => {
        vi.resetModules()
        fetchMedusaJson.mockReset()
        query = {}
        vi.stubGlobal('defineEventHandler', (value: Handler) => value)
        vi.stubGlobal('setHeader', vi.fn())
        vi.stubGlobal('getQuery', () => query)
        vi.stubGlobal('createError', (input: { statusCode: number; statusMessage: string }) => Object.assign(new Error(input.statusMessage), input))

        handler = (await import('../../../../server/api/blog/posts')).default as Handler
    })

    it('passes the category id and a capped limit to Medusa', async () => {
        query = { category: 'stiliaus-patarimai', limit: '500', offset: '12' }
        const handles = { 'en-US': 'style-guides', 'lt-LT': 'stiliaus-patarimai' }
        fetchMedusaJson.mockImplementation((_event: unknown, url: string) =>
            Promise.resolve(
                url.startsWith('/store/blog/categories')
                    ? categoriesPayload
                    : url.startsWith('/store/localized-handles')
                      ? { entity_id: 'bc_1', handles }
                      : { posts: [{ id: 'bp_1', slug: 'a', category_id: 'bc_1', reading_minutes: 3 }], count: 13 }
            )
        )

        const result = (await handler({})) as {
            posts: { category: { slug: string } | null; readingMinutes: number }[]
            count: number
            categoryHandles?: Record<string, string>
        }

        expect(fetchMedusaJson).toHaveBeenCalledWith({}, '/store/blog/categories?limit=100&offset=0', { method: 'GET' })
        expect(fetchMedusaJson).toHaveBeenCalledWith(
            {},
            '/store/localized-handles?entity_type=blog_category&handle=stiliaus-patarimai',
            { method: 'GET' }
        )
        expect(fetchMedusaJson).toHaveBeenCalledWith({}, '/store/blog/posts?limit=50&offset=12&category_id=bc_1', { method: 'GET' })
        expect(result.count).toBe(13)
        expect(result.categoryHandles).toEqual(handles)
        expect(result.posts[0]).toMatchObject({ category: { slug: 'style-guides' }, readingMinutes: 3 })
    })

    it('uses the default page size without a category', async () => {
        fetchMedusaJson.mockResolvedValueOnce({ categories: [] }).mockResolvedValueOnce({ posts: [], count: 0 })

        await handler({})

        expect(fetchMedusaJson).toHaveBeenNthCalledWith(2, {}, '/store/blog/posts?limit=12&offset=0', { method: 'GET' })
    })

    it('answers 404 for a category that does not exist', async () => {
        query = { category: 'unknown-category' }
        fetchMedusaJson.mockImplementation((_event: unknown, url: string) =>
            url.startsWith('/store/localized-handles')
                ? Promise.reject(Object.assign(new Error('Not found'), { statusCode: 404 }))
                : Promise.resolve(categoriesPayload)
        )

        await expect(handler({})).rejects.toMatchObject({ statusCode: 404 })
        expect(fetchMedusaJson).toHaveBeenCalledTimes(2)
    })
})

describe('fetchRelatedBlogPosts', () => {
    beforeEach(() => {
        vi.resetModules()
        fetchMedusaJson.mockReset()
    })

    it('lists posts from the same category first, then the newest, without duplicates or the post itself', async () => {
        const { createBlogCategoryMap, fetchRelatedBlogPosts } = await import('../../../../server/utils/blog')
        const categoryMap = createBlogCategoryMap([])
        const summary = (id: string, categoryId: string | null) => ({ id, slug: id, category_id: categoryId, reading_minutes: 2 })

        fetchMedusaJson.mockImplementation((_event: unknown, url: string) =>
            Promise.resolve(
                url.includes('category_id=bc_1')
                    ? { posts: [summary('bp_2', 'bc_1')], count: 1 }
                    : { posts: [summary('bp_3', null), summary('bp_2', 'bc_1'), summary('bp_4', null)], count: 3 }
            )
        )

        const related = await fetchRelatedBlogPosts({} as never, { id: 'bp_1', category: { id: 'bc_1' } } as never, categoryMap, 3)

        expect(related.map((post) => post.id)).toEqual(['bp_2', 'bp_3', 'bp_4'])
        expect(fetchMedusaJson).toHaveBeenCalledWith({}, '/store/blog/posts?limit=3&offset=0&category_id=bc_1&exclude_id=bp_1', { method: 'GET' })
        expect(fetchMedusaJson).toHaveBeenCalledWith({}, '/store/blog/posts?limit=6&offset=0&exclude_id=bp_1', { method: 'GET' })
    })
})
