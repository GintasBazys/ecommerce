import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
    assertMedusaResponse,
    createMedusaHeaders,
    getMedusaUrl,
    getSetCookieHeaders,
    STOREFRONT_PROXY_SECRET_HEADER,
    toUpstreamError
} from '../../../../server/utils/medusa-proxy'

function createError(input: { statusCode: number; statusMessage: string; data?: unknown }) {
    return Object.assign(new Error(input.statusMessage), input)
}

describe('medusa proxy utilities', () => {
    beforeEach(() => {
        vi.stubGlobal('createError', createError)
        vi.spyOn(console, 'error').mockImplementation(() => {})
    })

    it('does not expose upstream error messages to callers', async () => {
        const response = new Response(JSON.stringify({ message: 'Internal Medusa stack detail' }), {
            status: 422,
            statusText: 'Unprocessable Entity',
            headers: { 'Content-Type': 'application/json' },
        })

        await expect(assertMedusaResponse(response, 'Could not update this cart.')).rejects.toMatchObject({
            statusCode: 422,
            statusMessage: 'Could not update this cart.',
            upstreamMessage: 'Internal Medusa stack detail',
        })

        await expect(assertMedusaResponse(new Response(JSON.stringify({ message: 'Hidden detail' }), { status: 500 }), 'Safe message')).rejects.not.toMatchObject({
            data: expect.objectContaining({ upstreamMessage: 'Hidden detail' }),
        })
    })

    it('maps upstream server errors to a safe gateway error', async () => {
        const response = new Response(JSON.stringify({ message: 'Database connection failed' }), { status: 503 })

        await expect(assertMedusaResponse(response, 'Regional pricing is temporarily unavailable')).rejects.toMatchObject({
            statusCode: 502,
            statusMessage: 'Regional pricing is temporarily unavailable',
        })
        expect(console.error).not.toHaveBeenCalled()
    })

    it('preserves intentional local H3 errors', () => {
        const localError = createError({ statusCode: 400, statusMessage: 'Invalid region_id' })

        expect(toUpstreamError(localError, 'Fallback')).toBe(localError)
    })

    it.each([
        [{ cause: { code: 'ECONNREFUSED' } }, 'network'],
        [{ code: 'ENOTFOUND' }, 'network'],
        [{ cause: { code: 'ECONNRESET' } }, 'network'],
        [{ code: 'ETIMEDOUT' }, 'timeout'],
        [{ name: 'AbortError' }, 'timeout'],
    ])('maps dependency failures to temporary unavailability', (sourceError, failureCategory) => {
        const error = toUpstreamError(sourceError, 'Fallback') as Error & { dependencyFailure?: string; statusCode?: number }

        expect(error).toMatchObject({ statusCode: 503, statusMessage: 'Medusa is unavailable' })
        expect(error.dependencyFailure).toBe(failureCategory)
        expect(Object.keys(error)).not.toContain('dependencyFailure')
    })

    it('uses generic copy when server configuration is missing', () => {
        vi.stubGlobal('useRuntimeConfig', () => ({ medusaUrl: '', public: { MEDUSA_URL: '' } }))

        expect(() => getMedusaUrl({} as never, '/store/regions')).toThrow('Internal server error')
    })

    it('passes through successful Medusa responses', async () => {
        const response = new Response(JSON.stringify({ ok: true }), { status: 200 })

        await expect(assertMedusaResponse(response, 'Should not fail')).resolves.toBe(response)
    })

    it('reads set-cookie headers from a response', () => {
        const response = new Response(null, {
            headers: {
                'set-cookie': 'cart_id=cart_123; Path=/',
            },
        })

        expect(getSetCookieHeaders(response)).toEqual(['cart_id=cart_123; Path=/'])
    })

    it('sends the storefront proxy secret to Medusa when it is configured', () => {
        const event = { node: { req: { headers: {} } } } as never
        vi.stubGlobal('getHeader', () => undefined)
        vi.stubGlobal('getRequestURL', () => new URL('http://shop.test/'))
        vi.stubGlobal('useRuntimeConfig', () => ({ storefrontProxySecret: 'proxy-secret', public: { PUBLISHABLE_KEY: 'pk_test' } }))

        expect(createMedusaHeaders(event).get(STOREFRONT_PROXY_SECRET_HEADER)).toBe('proxy-secret')

        vi.stubGlobal('useRuntimeConfig', () => ({ storefrontProxySecret: '', public: { PUBLISHABLE_KEY: 'pk_test' } }))

        expect(createMedusaHeaders(event).has(STOREFRONT_PROXY_SECRET_HEADER)).toBe(false)
    })

    it('tells Medusa the shopper connected over HTTPS so it sets its Secure session cookie', () => {
        const event = { node: { req: { headers: {} } } } as never
        vi.stubGlobal('useRuntimeConfig', () => ({ public: { PUBLISHABLE_KEY: 'pk_test' } }))
        vi.stubGlobal('getHeader', (_event: unknown, name: string) => (name === 'x-forwarded-proto' ? 'https' : undefined))
        vi.stubGlobal('getRequestURL', () => new URL('http://storefront:3000/'))

        expect(createMedusaHeaders(event).get('x-forwarded-proto')).toBe('https')

        vi.stubGlobal('getHeader', () => undefined)

        expect(createMedusaHeaders(event).has('x-forwarded-proto')).toBe(false)
    })
})
