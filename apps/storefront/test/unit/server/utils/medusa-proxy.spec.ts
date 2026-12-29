import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
    assertMedusaResponse,
    createMedusaHeaders,
    fetchMedusaResponse,
    getDependencyFailure,
    getMedusaUrl,
    getRequestLocale,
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
        vi.stubGlobal('getQuery', () => ({}))
        vi.spyOn(console, 'error').mockImplementation(() => {})
    })

    it('sends generic copy for a refusal it does not know, and keeps Medusa\'s text for the server', async () => {
        const response = new Response(JSON.stringify({ message: 'Internal Medusa stack detail' }), {
            status: 422,
            statusText: 'Unprocessable Entity',
            headers: { 'Content-Type': 'application/json' },
        })

        const error = await assertMedusaResponse(response).catch((caught: unknown) => caught)

        expect(error).toMatchObject({ statusCode: 422, statusMessage: 'api.generic', upstreamMessage: 'Internal Medusa stack detail' })
        expect((error as { data?: unknown }).data).toBeUndefined()
        expect(Object.keys(error as object)).not.toContain('upstreamMessage')
    })

    it('maps upstream server errors to a safe gateway error', async () => {
        const response = new Response(JSON.stringify({ message: 'Database connection failed' }), { status: 503 })

        await expect(assertMedusaResponse(response)).rejects.toMatchObject({
            statusCode: 502,
            statusMessage: 'api.generic',
        })
        expect(console.error).toHaveBeenCalledWith('Medusa request failed', { status: 503, type: undefined, upstreamMessage: 'Database connection failed' })
    })

    it.each([
        [{ type: 'not_allowed', message: 'Some variant does not have the required inventory' }, 'api.refusal.insufficientStock'],
        [{ type: 'invalid_data', message: 'The promotion code SUMMER is invalid' }, 'api.refusal.promoInvalid'],
        [{ type: 'invalid_data', message: 'Promotion code "SUMMER" not found' }, 'api.refusal.promoInvalid'],
        [{ type: 'invalid_data', message: 'Gift card (GC-1) has expired' }, 'api.refusal.giftCardExpired'],
        [{ type: 'invalid_data', message: 'Gift card (GC-1) has no balance' }, 'api.refusal.giftCardEmpty'],
        [{ type: 'invalid_data', message: 'Gift card (GC-1) already applied to cart' }, 'api.refusal.giftCardApplied'],
        [{ type: 'invalid_data', message: 'Gift card is already redeemed' }, 'api.refusal.giftCardEmpty'],
        [{ type: 'invalid_data', message: 'Gift card (GC-1) currency does not match cart currency' }, 'api.refusal.giftCardCurrency'],
        [{ type: 'not_allowed', message: 'Cart is already being completed by another request' }, 'api.refusal.orderInProgress'],
        [{ type: 'not_found', message: 'Gift card not found' }, 'api.refusal.giftCardNotFound'],
        [{ type: 'payment_authorization_error', message: 'Card declined' }, 'api.paymentDeclined'],
    ])('turns a known Medusa refusal into customer copy', async (payload, key) => {
        const error = await assertMedusaResponse(new Response(JSON.stringify(payload), { status: 400 })).catch((caught: unknown) => caught)

        expect(error).toMatchObject({ statusCode: 400, statusMessage: key, data: { customerMessage: key } })
        expect((error as { statusMessage: string }).statusMessage).not.toContain(payload.message)
    })

    it('does not mistake a gift card missing from the cart for an unknown code', async () => {
        const response = new Response(JSON.stringify({ type: 'invalid_data', message: 'Gift card (GC-1) not found in cart' }), { status: 400 })

        await expect(assertMedusaResponse(response)).rejects.toMatchObject({ statusMessage: 'api.generic' })
    })

    // Such a cart must never be swapped for a new one: the shopper would pay for the same items twice.
    it.each([
        [400, "PaymentIntent pi_1 succeeded and wasn't refunded, so its payment session can't be deleted", 400, 'api.refusal.cartAlreadyPaid'],
        [500, 'Could not delete all payment sessions', 409, 'api.refusal.paymentInProgress'],
        [500, 'An unknown error occurred.', 502, 'api.generic']
    ])('explains why a cart with a payment cannot be changed (%i %s)', async (status, message, statusCode, statusMessage) => {
        const response = new Response(JSON.stringify({ message }), { status })

        await expect(assertMedusaResponse(response)).rejects.toMatchObject({ statusCode, statusMessage })
    })

    it('logs an unexpected failure and sends generic copy', () => {
        const error = toUpstreamError(new TypeError('cannot read properties of undefined'), 'Failed to update cart')

        expect(error).toMatchObject({ statusCode: 500, statusMessage: 'api.generic' })
        expect(console.error).toHaveBeenCalledWith('Failed to update cart', expect.any(TypeError))
    })

    it('preserves intentional local H3 errors', () => {
        const localError = createError({ statusCode: 400, statusMessage: 'Local validation message' })

        expect(toUpstreamError(localError, 'Fallback')).toBe(localError)
    })

    it.each([
        [{ cause: { code: 'ECONNREFUSED' } }, 'network'],
        [{ code: 'ENOTFOUND' }, 'network'],
        [{ cause: { code: 'ECONNRESET' } }, 'network'],
        [{ code: 'ETIMEDOUT' }, 'timeout'],
        [{ name: 'TimeoutError' }, 'timeout'],
    ])('maps dependency failures to temporary unavailability', (sourceError, failureCategory) => {
        const error = toUpstreamError(sourceError, 'Fallback')

        expect(error).toMatchObject({ statusCode: 503, statusMessage: "api.unavailable" })
        expect(getDependencyFailure(error)).toBe(failureCategory)
        expect(Object.keys(error)).not.toContain('dependencyFailure')
    })

    it.each([
        ['after 15 seconds unless told otherwise', {}, 15_000],
        ['after the time a slow request asks for', { timeoutMs: 60_000 }, 60_000],
    ])('gives up on a stalled Medusa %s', async (_when, options, expectedMs) => {
        vi.stubGlobal('useRuntimeConfig', () => ({ medusaUrl: 'http://medusa:9000', public: { publishableKey: 'pk_test' } }))
        vi.stubGlobal('getHeader', () => undefined)
        vi.stubGlobal('getRequestURL', () => new URL('http://shop.test/'))
        const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort(new DOMException('Too slow', 'TimeoutError')))
        // Like the real fetch, fails with the signal's reason.
        vi.stubGlobal('fetch', async (_url: string, { signal }: RequestInit) => signal?.throwIfAborted())

        const request = fetchMedusaResponse({ node: { req: { headers: {} } } } as never, '/store/regions', options)

        await expect(request).rejects.toMatchObject({ statusCode: 503 })
        expect(timeout).toHaveBeenCalledWith(expectedMs)
    })

    it('uses generic copy when server configuration is missing', () => {
        vi.stubGlobal('useRuntimeConfig', () => ({ medusaUrl: '', public: { medusaUrl: '' } }))

        expect(() => getMedusaUrl({} as never, '/store/regions')).toThrow('api.generic')
    })

    it.each([
        '/store/products/../orders/order_1',
        '/store/products/../orders/order_1#/reviews?limit=5',
        '/store/products/%2e%2e/orders/order_1',
        '/store/products/.%2E/orders/order_1',
        '/store/products/..\\orders/order_1',
        '/store/orders/order_1#/reviews',
        '//example.com/store/orders',
    ])('refuses the path %s, which would reach another route', (path) => {
        vi.stubGlobal('useRuntimeConfig', () => ({ medusaUrl: 'http://medusa:9000', public: { medusaUrl: '' } }))

        expect(() => getMedusaUrl({} as never, path)).toThrow('api.generic')
    })

    it('leaves ordinary paths and their query as they are', () => {
        vi.stubGlobal('useRuntimeConfig', () => ({ medusaUrl: 'http://medusa:9000/', public: { medusaUrl: '' } }))
        const path = `/store/blog/posts/${encodeURIComponent("žiemos batai/50% off #1?")}?fields=*items,+email&back=../x`

        expect(getMedusaUrl({} as never, path)).toBe(`http://medusa:9000${path}`)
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
        vi.stubGlobal('useRuntimeConfig', () => ({ storefrontProxySecret: 'proxy-secret', public: { publishableKey: 'pk_test' } }))

        expect(createMedusaHeaders(event).get(STOREFRONT_PROXY_SECRET_HEADER)).toBe('proxy-secret')

        vi.stubGlobal('useRuntimeConfig', () => ({ storefrontProxySecret: '', public: { publishableKey: 'pk_test' } }))

        expect(createMedusaHeaders(event).has(STOREFRONT_PROXY_SECRET_HEADER)).toBe(false)
    })

    it('tells Medusa the shopper connected over HTTPS so it sets its Secure session cookie', () => {
        const event = { node: { req: { headers: {} } } } as never
        vi.stubGlobal('useRuntimeConfig', () => ({ public: { publishableKey: 'pk_test' } }))
        vi.stubGlobal('getHeader', (_event: unknown, name: string) => (name === 'x-forwarded-proto' ? 'https' : undefined))
        vi.stubGlobal('getRequestURL', () => new URL('http://storefront:3000/'))

        expect(createMedusaHeaders(event).get('x-forwarded-proto')).toBe('https')

        vi.stubGlobal('getHeader', () => undefined)

        expect(createMedusaHeaders(event).has('x-forwarded-proto')).toBe(false)
    })

    it('reads the shopper\'s locale from the request query, accepting only the storefront\'s languages', () => {
        const event = {} as never

        for (const locale of ['en-US', 'lt-LT']) {
            vi.stubGlobal('getQuery', () => ({ locale }))
            expect(getRequestLocale(event)).toBe(locale)
        }

        // A well-formed locale the storefront does not offer would be stored on carts and customers, and their
        // emails would fall back to English.
        for (const locale of ['de-DE', 'lt', 'LT-lt', 'lt-LT\nx-evil: 1', ['lt-LT'], undefined]) {
            vi.stubGlobal('getQuery', () => ({ locale }))
            expect(getRequestLocale(event)).toBeNull()
        }
    })

    it('asks Medusa for translated text in the request\'s locale', () => {
        const event = { node: { req: { headers: {} } } } as never
        vi.stubGlobal('useRuntimeConfig', () => ({ public: { publishableKey: 'pk_test' } }))
        vi.stubGlobal('getHeader', () => undefined)
        vi.stubGlobal('getRequestURL', () => new URL('http://shop.test/'))

        vi.stubGlobal('getQuery', () => ({ locale: 'lt-LT' }))
        expect(createMedusaHeaders(event).get('x-medusa-locale')).toBe('lt-LT')

        vi.stubGlobal('getQuery', () => ({}))
        expect(createMedusaHeaders(event).has('x-medusa-locale')).toBe(false)
    })
})
