import { beforeEach, describe, expect, it, vi } from 'vitest'

const fetchMedusaJson = vi.fn()
const resolveLocalizedHandle = vi.fn()

vi.mock('../../../../server/utils/medusa-proxy', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../../server/utils/medusa-proxy')>()),
    fetchMedusaJson: (...args: unknown[]) => fetchMedusaJson(...args),
}))
vi.mock('../../../../server/utils/localized-handles', () => ({
    resolveLocalizedHandle: (...args: unknown[]) => resolveLocalizedHandle(...args),
}))

type Handler = (event: unknown) => Promise<unknown>

function createError(input: { statusCode: number; statusMessage?: string }) {
    return Object.assign(new Error(input.statusMessage), input)
}

describe('GET /api/products/product', () => {
    let handler: Handler
    let query: Record<string, unknown>

    beforeEach(async () => {
        vi.resetModules()
        fetchMedusaJson.mockReset()
        resolveLocalizedHandle.mockReset()
        query = { handle: 'marskineliai', region_id: 'reg_eu', country_code: 'LT' }
        vi.stubGlobal('createError', createError)
        vi.stubGlobal('defineEventHandler', (value: Handler) => value)
        vi.stubGlobal('setHeader', vi.fn())
        vi.stubGlobal('getQuery', () => query)

        handler = (await import('../../../../server/api/products/product')).default as Handler
    })

    it('finds the product by its handle in any language and sends its handles in every language', async () => {
        const handles = { en: 't-shirt', lt: 'marskineliai' }
        resolveLocalizedHandle.mockResolvedValue({ ownHandle: 't-shirt', handles })
        fetchMedusaJson.mockResolvedValue({ products: [{ id: 'prod_1', handle: 't-shirt' }] })

        expect(await handler({})).toEqual({ product: { id: 'prod_1', handle: 't-shirt' }, handles })

        const params = new URL(fetchMedusaJson.mock.calls[0]?.[1] as string, 'https://medusa.test').searchParams
        expect(params.get('handle')).toBe('t-shirt')
        expect(params.get('country_code')).toBe('lt')
        expect(params.get('fields')).toContain('*categories')
    })

    it('answers null for an unknown handle without asking for products', async () => {
        resolveLocalizedHandle.mockResolvedValue(null)

        expect(await handler({})).toEqual({ product: null })
        expect(fetchMedusaJson).not.toHaveBeenCalled()
    })

    it('refuses a request without a country', async () => {
        query = { ...query, country_code: undefined }

        await expect(handler({})).rejects.toMatchObject({ statusCode: 400 })
    })
})
