import { beforeEach, describe, expect, it, vi } from 'vitest'

import { assertCartOwnership, createCartWithItems, getSessionCartId, isPoisonedPaymentSessionError, syncCartContext } from '../../../../server/utils/cart'

const { fetchMedusaResponse, fetchMedusaJson, getRequestLocale } = vi.hoisted(() => ({
    fetchMedusaResponse: vi.fn(),
    fetchMedusaJson: vi.fn(),
    getRequestLocale: vi.fn()
}))

vi.mock('../../../../server/utils/medusa-proxy', async (importOriginal) => ({
    getUpstreamMessage: (await importOriginal<typeof import('../../../../server/utils/medusa-proxy')>()).getUpstreamMessage,
    fetchMedusaResponse,
    fetchMedusaJson,
    getRequestLocale,
    assertMedusaResponse: vi.fn(),
    safeJson: (response: { json: () => unknown }) => response.json()
}))

function createError(input: { statusCode: number; statusMessage: string; data?: unknown }) {
    return Object.assign(new Error(input.statusMessage), input)
}

describe('server cart utilities', () => {
    beforeEach(() => {
        vi.stubGlobal('createError', createError)
        vi.clearAllMocks()
        getRequestLocale.mockReturnValue(null)
    })

    it('reads the current cart id from supported session cookies', () => {
        vi.stubGlobal('parseCookies', () => ({ cart_id: 'cart_current' }))

        expect(getSessionCartId({} as never)).toBe('cart_current')

        vi.stubGlobal('parseCookies', () => ({ cartId: 'cart_legacy' }))

        expect(getSessionCartId({} as never)).toBe('cart_legacy')
    })

    it.each(['../orders/order_1#', 'cart_1/../../orders/order_1', 'order_1', ''])('ignores a cart cookie that is not a cart id: %s', (cartId) => {
        vi.stubGlobal('parseCookies', () => ({ cart_id: cartId }))

        expect(getSessionCartId({} as never)).toBeNull()
        expect(() => assertCartOwnership({} as never, cartId)).toThrow('api.cart.notFound')
    })

    it('allows the matching session cart', () => {
        vi.stubGlobal('parseCookies', () => ({ cart_id: 'cart_123' }))

        expect(assertCartOwnership({} as never, 'cart_123')).toBe('cart_123')
    })

    it('rejects a missing request cart id', () => {
        vi.stubGlobal('parseCookies', () => ({ cart_id: 'cart_123' }))

        expect(() => assertCartOwnership({} as never, null)).toThrow("api.cart.notFound")
    })

    it('rejects a cart that does not match the session', () => {
        vi.stubGlobal('parseCookies', () => ({ cart_id: 'cart_123' }))

        expect(() => assertCartOwnership({} as never, 'cart_other')).toThrow("api.cart.notFound")
    })

    it('detects poisoned payment session messages without exposing them publicly', () => {
        expect(
            isPoisonedPaymentSessionError({
                statusMessage: 'Could not update this cart.',
                upstreamMessage: 'The payment session cannot be cleared',
            })
        ).toBe(true)
        // statusMessage is the storefront's own copy, never Medusa's text.
        expect(isPoisonedPaymentSessionError({ statusMessage: 'payment session' })).toBe(false)
    })

    it('creates a cart with all valid items and the country in one request', async () => {
        fetchMedusaResponse.mockResolvedValue({ json: () => ({ cart: { id: 'cart_new' } }) })
        fetchMedusaJson.mockResolvedValue({ cart: { id: 'cart_new', items: [] } })

        const cart = await createCartWithItems({} as never, 'reg_1', 'DE', [
            { id: 'item_1', variant_id: 'variant_1', quantity: 2 },
            { id: 'item_2', variant_id: null, quantity: 1 },
            { id: 'item_3', variant_id: 'variant_3', quantity: 0 }
        ], { cookie: '' })

        expect(fetchMedusaResponse).toHaveBeenCalledTimes(1)
        expect(fetchMedusaResponse).toHaveBeenCalledWith({}, '/store/carts', {
            cookie: '',
            method: 'POST',
            body: JSON.stringify({
                region_id: 'reg_1',
                items: [{ variant_id: 'variant_1', quantity: 2 }],
                shipping_address: { country_code: 'de' }
            })
        })
        expect(fetchMedusaJson).toHaveBeenCalledTimes(1)
        expect(fetchMedusaJson.mock.calls[0]?.[1]).toMatch(/^\/store\/carts\/cart_new\?fields=/)
        expect(cart).toEqual({ id: 'cart_new', items: [] })
    })

    it('creates the cart in the request\'s locale so Medusa translates its items', async () => {
        getRequestLocale.mockReturnValue('lt-LT')
        fetchMedusaResponse.mockResolvedValue({ json: () => ({ cart: { id: 'cart_new' } }) })
        fetchMedusaJson.mockResolvedValue({ cart: { id: 'cart_new', items: [] } })

        await createCartWithItems({} as never, 'reg_1', null, [])

        expect(JSON.parse(fetchMedusaResponse.mock.calls[0]?.[2].body)).toEqual({ region_id: 'reg_1', locale: 'lt-LT' })
    })

    it('moves an existing cart to the request\'s locale, and leaves one already in it alone', async () => {
        getRequestLocale.mockReturnValue('lt-LT')
        fetchMedusaJson.mockResolvedValue({ cart: { id: 'cart_1', locale: 'lt-LT' } })

        await syncCartContext({} as never, { id: 'cart_1', locale: 'en-US' }, null)

        expect(fetchMedusaJson).toHaveBeenNthCalledWith(1, {}, '/store/carts/cart_1', { method: 'POST', body: JSON.stringify({ locale: 'lt-LT' }) })

        fetchMedusaJson.mockClear()
        const cart = { id: 'cart_1', locale: 'lt-LT' }

        expect(await syncCartContext({} as never, cart, null)).toBe(cart)
        expect(fetchMedusaJson).not.toHaveBeenCalled()
    })
})
