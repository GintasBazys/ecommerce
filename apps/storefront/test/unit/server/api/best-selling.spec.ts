import { beforeEach, describe, expect, it, vi } from 'vitest'

const { fetchMedusaJson } = vi.hoisted(() => ({ fetchMedusaJson: vi.fn() }))

vi.mock('../../../../server/utils/medusa-proxy', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../../server/utils/medusa-proxy')>()),
    fetchMedusaJson,
}))

function createError(input: { statusCode: number; statusMessage: string }) {
    return Object.assign(new Error(input.statusMessage), input)
}

type Handler = (event: unknown) => Promise<unknown>
type CacheOptions = {
    getKey: (...args: unknown[]) => string
}

describe('GET /api/categories/best-selling', () => {
    let handler: Handler
    let options: CacheOptions
    let query: Record<string, unknown>
    let cookies: Record<string, string>

    beforeEach(async () => {
        vi.resetModules()
        fetchMedusaJson.mockReset().mockResolvedValue({ products: [{ id: 'prod_1', title: 'Mug', categories: [{ id: 'pcat_1' }] }] })
        query = { region_id: 'reg_eu', country_code: 'lt', locale: 'lt-LT' }
        cookies = {}
        vi.stubGlobal('createError', createError)
        vi.stubGlobal('defineEventHandler', (value: Handler) => value)
        vi.stubGlobal('setHeader', vi.fn())
        vi.stubGlobal('getQuery', () => query)
        vi.stubGlobal('getCookie', (_event: unknown, name: string) => cookies[name])
        vi.stubGlobal('defineCachedFunction', (fn: unknown, opts: CacheOptions) => {
            options = opts
            return fn
        })

        handler = (await import('../../../../server/api/categories/best-selling')).default as Handler
    })

    it('asks Medusa without the shopper cookie, returns product cards and keys the entry on the whole query', async () => {
        const { products } = (await handler({})) as { products: Record<string, unknown>[] }
        expect(products[0]).toMatchObject({ id: 'prod_1', title: 'Mug' })
        expect(products[0]).not.toHaveProperty('categories')

        const [, path, requestOptions] = fetchMedusaJson.mock.calls[0] ?? []
        expect(path).toContain('region_id=reg_eu')
        expect(path).toContain('country_code=lt')
        expect(requestOptions).toEqual({ cookie: '' })

        const args = { regionId: 'reg_eu', countryCode: 'lt' }
        expect(options.getKey({}, args)).toBe('lt-LT:reg_eu:lt')
    })

    it('always asks for the same page, so made-up limits and offsets cannot fill the cache', async () => {
        query = { ...query, country_code: 'LT', limit: '48', offset: '96' }

        await handler({})

        expect(fetchMedusaJson.mock.calls[0]?.[1]).toBe('/store/products/bestselling?region_id=reg_eu&limit=16&country_code=lt')
    })

    it('asks Medusa uncached with the session for a signed-in shopper, whose prices can follow their customer group', async () => {
        cookies['connect.sid'] = 's%3Asession'
        await handler({})

        expect(fetchMedusaJson.mock.calls[0]?.[2]).toEqual({})
    })

    it('refuses a missing region before asking Medusa', async () => {
        query = {}

        await expect(handler({})).rejects.toMatchObject({ statusCode: 400 })
        expect(fetchMedusaJson).not.toHaveBeenCalled()
    })
})
