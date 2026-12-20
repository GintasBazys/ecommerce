import { beforeEach, describe, expect, it, vi } from 'vitest'

const fetchMedusaJson = vi.fn()

vi.mock('../../../../server/utils/medusa-proxy', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../../server/utils/medusa-proxy')>()),
    fetchMedusaJson: (...args: unknown[]) => fetchMedusaJson(...args),
}))

type Handler = (event: unknown) => Promise<unknown>

function category(index: number) {
    return { id: `pcat_${index}`, name: `Category ${index}`, handle: `category-${index}`, parent_category_id: null, product_category_image: [] }
}

describe('GET /api/categories/navigation', () => {
    let handler: Handler

    beforeEach(async () => {
        vi.resetModules()
        fetchMedusaJson.mockReset()
        vi.stubGlobal('defineEventHandler', (value: Handler) => value)
        vi.stubGlobal('setHeader', vi.fn())

        handler = (await import('../../../../server/api/categories/navigation')).default as Handler
    })

    it('pages through every category, past Medusa\'s default page of 50', async () => {
        const all = Array.from({ length: 130 }, (_, index) => category(index))
        fetchMedusaJson.mockImplementation((_event: unknown, path: string) => {
            const offset = Number(new URL(path, 'https://medusa.test').searchParams.get('offset'))
            return Promise.resolve({ product_categories: all.slice(offset, offset + 100), count: all.length })
        })

        const categories = (await handler({})) as { id: string }[]

        expect(categories).toHaveLength(130)
        expect(fetchMedusaJson).toHaveBeenCalledTimes(2)
        expect(fetchMedusaJson.mock.calls.map(([, path]) => new URL(path as string, 'https://medusa.test').searchParams.get('offset'))).toEqual(['0', '100'])
        expect(fetchMedusaJson.mock.calls[0]?.[2]).toEqual({ cookie: '' })
    })
})
