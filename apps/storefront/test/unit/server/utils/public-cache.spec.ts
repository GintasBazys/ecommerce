import { beforeEach, describe, expect, it, vi } from 'vitest'

import { definePublicCachedFunction } from '../../../../server/utils/public-cache'

type CacheOptions = {
    name: string
    group: string
    maxAge: number
    swr: boolean
    getKey: (...args: unknown[]) => string
    validate: (entry: { value?: unknown; mtime?: number }) => boolean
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

        expect(options).toMatchObject({ name: 'regions', group: 'medusa', maxAge: 60, swr: true })
    })

    it('does not serve an entry older than five minutes, however long nobody asked for it', () => {
        definePublicCachedFunction('regions', async () => [])
        const minutesAgo = (minutes: number) => Date.now() - minutes * 60 * 1000

        expect(options.validate({ value: [], mtime: minutesAgo(4) })).toBe(true)
        expect(options.validate({ value: [], mtime: minutesAgo(6) })).toBe(false)
        expect(options.validate({ mtime: minutesAgo(0) })).toBe(false)
    })

    it('keys entries by the allowlisted language and the given parts, escaped', () => {
        definePublicCachedFunction('best-selling', async (_event, _region: string) => [], {
            keyOf: (_event, region) => [region, 8]
        })

        query = { locale: 'lt-LT' }
        expect(options.getKey({}, 'reg:1/x')).toBe('lt-LT:reg%3A1%2Fx:8')

        // A language the shop does not have reaches Medusa as no language, so it shares the default entry.
        query = { locale: 'xx-XX' }
        expect(options.getKey({}, 'reg_1')).toBe('default:reg_1:8')
    })
})
