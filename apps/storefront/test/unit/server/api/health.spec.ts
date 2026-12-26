import { beforeEach, describe, expect, it, vi } from 'vitest'

function createError(input: { statusCode: number; statusMessage: string }) {
    return Object.assign(new Error(input.statusMessage), input)
}

type HealthHandler = (event: unknown) => Promise<unknown>

describe('GET /api/health', () => {
    let handler: HealthHandler
    let setHeader: ReturnType<typeof vi.fn>

    beforeEach(async () => {
        setHeader = vi.fn()
        vi.stubGlobal('createError', createError)
        vi.stubGlobal('defineEventHandler', (value: HealthHandler) => value)
        vi.stubGlobal('setHeader', setHeader)
        vi.stubGlobal('useRuntimeConfig', () => ({
            medusaUrl: 'http://medusa:9000',
            public: { medusaUrl: '', publishableKey: 'pk_test' }
        }))
        vi.stubGlobal('getRequestURL', () => new URL('http://127.0.0.1:3000/api/health'))
        vi.stubGlobal('getHeader', () => undefined)
        vi.stubGlobal('getQuery', () => ({}))

        handler = (await import('../../../../server/api/health.get')).default as HealthHandler
    })

    const event = () => ({ node: { req: { headers: { cookie: 'connect.sid=secret' } } } })

    it('is ready when Medusa answers its health check, and is never cached', async () => {
        const fetch = vi.fn(async (_url: string, _init: RequestInit) => new Response('OK'))
        vi.stubGlobal('fetch', fetch)

        await expect(handler(event())).resolves.toEqual({ status: 'ok' })

        const [url, init] = fetch.mock.calls[0]!
        expect(url).toBe('http://medusa:9000/health')
        expect(new Headers(init.headers).has('cookie')).toBe(false)
        expect(setHeader).toHaveBeenCalledWith(expect.anything(), 'Cache-Control', 'no-store')
    })

    it.each([
        ['answers with an error', async () => new Response('', { status: 500 })],
        ['cannot be reached', async () => Promise.reject(Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNREFUSED' } }))]
    ])('is not ready when Medusa %s', async (_case, fetch) => {
        vi.stubGlobal('fetch', vi.fn(fetch))

        await expect(handler(event())).rejects.toMatchObject({ statusCode: 503 })
    })

    it('is not ready when Medusa does not answer in time', async () => {
        vi.useFakeTimers()
        vi.stubGlobal('fetch', vi.fn((_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
            init.signal?.addEventListener('abort', () => reject(init.signal?.reason))
        })))

        const result = expect(handler(event())).rejects.toMatchObject({ statusCode: 503 })
        await vi.advanceTimersByTimeAsync(3000)
        await result
        vi.useRealTimers()
    })
})
