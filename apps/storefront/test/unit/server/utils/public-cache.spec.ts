import { beforeEach, describe, expect, it, vi } from 'vitest'

import { definePublicCachedFunction, PUBLIC_DATA_MAX_AGE } from '../../../../server/utils/public-cache'

type CacheOptions = {
    name: string
    group: string
    maxAge: number
    swr: boolean
    getKey: (...args: unknown[]) => string
    shouldBypassCache?: (...args: unknown[]) => boolean
}

describe('definePublicCachedFunction', () => {
    let options: CacheOptions
    let query: Record<string, unknown>

    beforeEach(() => {
        query = {}
        vi.stubGlobal('getQuery', () => query)
        vi.stubGlobal('defineCachedFunction', (fn: unknown, opts: CacheOptions) => {
            options = opts
            return fn
        })
    })

    it('keeps entries briefly and serves stale ones while refreshing', () => {
        definePublicCachedFunction('regions', async () => [])

        expect(options).toMatchObject({ name: 'regions', group: 'medusa', maxAge: PUBLIC_DATA_MAX_AGE, swr: true })
        expect(PUBLIC_DATA_MAX_AGE).toBeLessThanOrEqual(300)
    })

    it('keys entries by the allowlisted language and the given parts, escaped', () => {
        const shouldBypassCache = () => false
        definePublicCachedFunction('best-selling', async (_event, _region: string) => [], {
            keyOf: (_event, region) => [region, 8],
            shouldBypassCache
        })

        query = { locale: 'lt-LT' }
        expect(options.getKey({}, 'reg:1/x')).toBe('lt-LT:reg%3A1%2Fx:8')

        // A language the shop does not have reaches Medusa as no language, so it shares the default entry.
        query = { locale: 'xx-XX' }
        expect(options.getKey({}, 'reg_1')).toBe('default:reg_1:8')
        expect(options.shouldBypassCache).toBe(shouldBypassCache)
    })
})
