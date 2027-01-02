import { beforeEach, describe, expect, it, vi } from 'vitest'

const { fetchMedusaJson } = vi.hoisted(() => ({ fetchMedusaJson: vi.fn() }))

vi.mock('../../../../server/utils/medusa-proxy', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../../server/utils/medusa-proxy')>()),
    fetchMedusaJson,
}))

type Handler = (event: unknown) => Promise<{ products: { id: string }[]; count: number }>

describe('GET /api/products/products?ids=', () => {
    let handler: Handler
    let query: Record<string, unknown>

    beforeEach(async () => {
        vi.resetModules()
        fetchMedusaJson.mockReset().mockResolvedValue({ products: [{ id: 'prod_a' }, { id: 'prod_b' }] })
        query = { region_id: 'reg_eu', country_code: 'lt' }
        vi.stubGlobal('createError', (input: object) => Object.assign(new Error('error'), input))
        vi.stubGlobal('defineEventHandler', (value: Handler) => value)
        vi.stubGlobal('setHeader', vi.fn())
        vi.stubGlobal('getQuery', () => query)
        handler = (await import('../../../../server/api/products/products')).default as unknown as Handler
    })

    it('loads every product in one Medusa request and keeps the order asked for', async () => {
        query.ids = 'prod_b,prod_gone,prod_a,prod_b,medusa-mug,../admin'
        const { products, count } = await handler({})

        expect(products.map(({ id }) => id)).toEqual(['prod_b', 'prod_a'])
        expect(count).toBe(2)
        expect(fetchMedusaJson).toHaveBeenCalledTimes(1)
        const params = new URL(fetchMedusaJson.mock.calls[0]?.[1] as string, 'http://medusa').searchParams
        expect(params.getAll('id[]')).toEqual(['prod_b', 'prod_gone', 'prod_a'])
        expect(params.get('limit')).toBe('3')
        expect(params.get('region_id')).toBe('reg_eu')
        expect(params.get('country_code')).toBe('lt')
    })

    it('asks for at most a page, and for nothing when no id is valid', async () => {
        query.ids = Array.from({ length: 60 }, (_, index) => `prod_${index}`).join(',')
        await handler({})
        expect(fetchMedusaJson.mock.calls[0]?.[1]).toContain('limit=48')

        fetchMedusaJson.mockClear()
        query.ids = 'medusa-mug'
        await expect(handler({})).resolves.toEqual({ products: [], count: 0 })
        expect(fetchMedusaJson).not.toHaveBeenCalled()
    })
})
