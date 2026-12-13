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

    it.each([
        [{ type: 'not_allowed', code: 'insufficient_inventory', message: 'Some variant does not have the required inventory' }, 'out_of_stock', "don't have enough"],
        [{ type: 'invalid_data', message: 'The promotion code SUMMER is invalid' }, 'promotion_invalid', 'promo code'],
        [{ type: 'invalid_data', message: 'Promotion code "SUMMER" not found' }, 'promotion_invalid', 'promo code'],
        [{ type: 'invalid_data', message: 'Gift card (GC-1) has expired' }, 'gift_card_invalid', 'expired'],
        [{ type: 'invalid_data', message: 'Gift card (GC-1) has no balance' }, 'gift_card_invalid', 'no balance'],
        [{ type: 'not_found', message: 'Gift card not found' }, 'gift_card_invalid', "couldn't find"],
        [{ type: 'payment_authorization_error', message: 'Card declined' }, 'payment_failed', "payment wasn't approved"],
    ])('turns a known Medusa refusal into customer copy', async (payload, code, copy) => {
        const response = new Response(JSON.stringify(payload), { status: 400 })

        const error = await assertMedusaResponse(response, 'Fallback copy').catch((caught: unknown) => caught)

        expect(error).toMatchObject({ statusCode: 400, data: { code } })
        expect((error as { statusMessage: string }).statusMessage).toContain(copy)
        expect((error as { statusMessage: string }).statusMessage).not.toContain(payload.message)
    })

    it('logs an unexpected failure and sends generic copy', () => {
        const error = toUpstreamError(new TypeError('cannot read properties of undefined'), 'Failed to update cart')

        expect(error).toMatchObject({ statusCode: 500, statusMessage: 'Something went wrong. Please try again.' })
        expect(console.error).toHaveBeenCalledWith('Failed to update cart', expect.any(TypeError))
    })

    it('preserves intentional local H3 errors', () => {
        const localError = createError({ statusCode: 400, statusMessage: "We couldn't complete that request. Please check your details and try again." })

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

        expect(error).toMatchObject({ statusCode: 503, statusMessage: "We're having trouble connecting right now. Please try again in a moment." })
        expect(error.dependencyFailure).toBe(failureCategory)
        expect(Object.keys(error)).not.toContain('dependencyFailure')
    })

    it('uses generic copy when server configuration is missing', () => {
        vi.stubGlobal('useRuntimeConfig', () => ({ medusaUrl: '', public: { MEDUSA_URL: '' } }))

        expect(() => getMedusaUrl({} as never, '/store/regions')).toThrow('Something went wrong. Please try again.')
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
