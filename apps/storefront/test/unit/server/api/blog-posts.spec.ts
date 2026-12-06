import { beforeEach, describe, expect, it, vi } from 'vitest'

const fetchMedusaJson = vi.fn()

vi.mock('../../../../server/utils/medusa-proxy', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../../server/utils/medusa-proxy')>()),
    fetchMedusaJson: (...args: unknown[]) => fetchMedusaJson(...args),
    toUpstreamError: (error: unknown) => error,
}))

type Handler = (event: unknown) => Promise<unknown>

const categoriesPayload = {
    categories: [{ id: 'bc_1', name: 'Stiliaus patarimai', slug: 'stiliaus-patarimai', description: null, post_count: 3 }],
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

    it('passes locale, category id and a capped limit to Medusa', async () => {
        query = { locale: 'lt', category: 'stiliaus-patarimai', limit: '500', offset: '12' }
        fetchMedusaJson
            .mockResolvedValueOnce(categoriesPayload)
            .mockResolvedValueOnce({ posts: [{ id: 'bp_1', slug: 'a', category_id: 'bc_1', reading_minutes: 3 }], count: 13 })

        const result = (await handler({})) as { posts: { category: { slug: string } | null; readingMinutes: number }[]; count: number }

        expect(fetchMedusaJson).toHaveBeenNthCalledWith(1, {}, '/store/blog/categories?limit=100&offset=0&locale=lt', { method: 'GET' })
        expect(fetchMedusaJson).toHaveBeenNthCalledWith(
            2,
            {},
            '/store/blog/posts?limit=50&offset=12&locale=lt&category_id=bc_1',
            { method: 'GET' }
        )
        expect(result.count).toBe(13)
        expect(result.posts[0]).toMatchObject({ category: { slug: 'stiliaus-patarimai' }, readingMinutes: 3 })
    })

    it('uses the default locale for unknown locales', async () => {
        query = { locale: 'de' }
        fetchMedusaJson.mockResolvedValueOnce({ categories: [] }).mockResolvedValueOnce({ posts: [], count: 0 })

        await handler({})

        expect(fetchMedusaJson).toHaveBeenNthCalledWith(2, {}, '/store/blog/posts?limit=12&offset=0&locale=en', { method: 'GET' })
    })

    it('answers 404 for a category that does not exist in the locale', async () => {
        query = { locale: 'lt', category: 'style-guides' }
        fetchMedusaJson.mockResolvedValueOnce(categoriesPayload)

        await expect(handler({})).rejects.toMatchObject({ statusCode: 404 })
        expect(fetchMedusaJson).toHaveBeenCalledTimes(1)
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

        const related = await fetchRelatedBlogPosts({} as never, { id: 'bp_1', category: { id: 'bc_1' } } as never, 'lt', categoryMap, 3)

        expect(related.map((post) => post.id)).toEqual(['bp_2', 'bp_3', 'bp_4'])
        expect(fetchMedusaJson).toHaveBeenCalledWith({}, '/store/blog/posts?limit=3&offset=0&locale=lt&category_id=bc_1&exclude_id=bp_1', { method: 'GET' })
        expect(fetchMedusaJson).toHaveBeenCalledWith({}, '/store/blog/posts?limit=6&offset=0&locale=lt&exclude_id=bp_1', { method: 'GET' })
    })
})
