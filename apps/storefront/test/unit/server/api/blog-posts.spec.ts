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

    it('passes locale, category id, exclusion and a capped limit to Medusa', async () => {
        query = { locale: 'lt', category: 'stiliaus-patarimai', exclude: 'bp_9', limit: '500', offset: '12' }
        fetchMedusaJson
            .mockResolvedValueOnce(categoriesPayload)
            .mockResolvedValueOnce({ posts: [{ id: 'bp_1', slug: 'a', category_id: 'bc_1', reading_minutes: 3 }], count: 13 })

        const result = (await handler({})) as { posts: { category: { slug: string } | null; readingMinutes: number }[]; count: number }

        expect(fetchMedusaJson).toHaveBeenNthCalledWith(1, {}, '/store/blog/categories?limit=100&offset=0&locale=lt', { method: 'GET' })
        expect(fetchMedusaJson).toHaveBeenNthCalledWith(
            2,
            {},
            '/store/blog/posts?limit=50&offset=12&locale=lt&category_id=bc_1&exclude_id=bp_9',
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
