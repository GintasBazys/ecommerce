
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createSetupStore } from '../../utils/stores'

import type { CartDTO as MedusaCart } from '@medusajs/types'

type CartStore = ReturnType<typeof import('../../../app/stores/cart').useCartStore>

const regionState: { regionStoreId: string | null; status: string } = {
    regionStoreId: 'reg_123',
    status: 'ready',
}

// Loading the cart (GET /api/cart/cart) and every other request are mocked apart.
let loadCartMock: ReturnType<typeof vi.fn>
let $fetchMock: ReturnType<typeof vi.fn>

function cart(overrides: Partial<MedusaCart> = {}): MedusaCart {
    return {
        id: 'cart_123',
        items: [],
        ...overrides,
    } as MedusaCart
}

function lineItem(id: string, variantId: string, quantity: number) {
    return {
        id,
        variant_id: variantId,
        quantity,
    }
}

function variant(overrides: Partial<Parameters<CartStore['addLineItem']>[0]> = {}): Parameters<CartStore['addLineItem']>[0] {
    return {
        id: 'variant_123',
        inventory_quantity: 10,
        ...overrides,
    }
}

async function createCartStore(): Promise<CartStore> {
    return createSetupStore<CartStore>(() => import('../../../app/stores/cart'), 'useCartStore', {
        useRegionStore: () => regionState,
    })
}

describe('useCartStore', () => {
    beforeEach(() => {
        regionState.regionStoreId = 'reg_123'
        regionState.status = 'ready'
        loadCartMock = vi.fn()
        $fetchMock = vi.fn()
        vi.stubGlobal('$fetch', (url: string, options: unknown) => (url === '/api/cart/cart' ? loadCartMock : $fetchMock)(url, options))
        vi.spyOn(console, 'error').mockImplementation(() => {})
    })

    it('loads cart for the selected region', async () => {
        const loadedCart = cart({ id: 'cart_loaded' })
        loadCartMock.mockResolvedValueOnce({ cart: loadedCart })
        const store = await createCartStore()

        await store.loadCart()

        expect(loadCartMock).toHaveBeenCalledWith('/api/cart/cart', { query: { region_id: 'reg_123' } })
        expect(store.cart.value).toEqual(loadedCart)
    })

    it('does not load a cart before regional context is ready', async () => {
        regionState.status = 'error'
        regionState.regionStoreId = null
        const store = await createCartStore()

        await store.loadCart()

        expect(loadCartMock).not.toHaveBeenCalled()
    })

    it('sums cart item quantities', async () => {
        const store = await createCartStore()

        expect(store.itemCount.value).toBe(0)

        store.cart.value = cart({
            items: [lineItem('item_1', 'variant_1', 2), lineItem('item_2', 'variant_2', 3)] as MedusaCart['items'],
        })

        expect(store.itemCount.value).toBe(5)
    })

    it('rejects adding a line item when no cart can be loaded', async () => {
        loadCartMock.mockResolvedValueOnce({})
        const store = await createCartStore()

        await expect(store.addLineItem(variant())).rejects.toThrow('Cart is not ready yet. Please try again.')
        expect($fetchMock).not.toHaveBeenCalled()
    })

    it('waits for a cart load already running before adding a line item', async () => {
        let resolveLoad: (value: unknown) => void = () => {}
        loadCartMock.mockReturnValueOnce(new Promise((resolve) => {
            resolveLoad = resolve
        }))
        $fetchMock.mockResolvedValueOnce({ cart: cart({ id: 'cart_loaded', items: [lineItem('item_1', 'variant_123', 1)] as MedusaCart['items'] }) })
        const store = await createCartStore()

        const load = store.loadCart()
        const add = store.addLineItem(variant())
        resolveLoad({ cart: cart({ id: 'cart_loaded' }) })
        await Promise.all([load, add])

        expect(loadCartMock).toHaveBeenCalledTimes(1)
        expect($fetchMock).toHaveBeenCalledWith('/api/cart/line-items', expect.objectContaining({
            body: { cartId: 'cart_loaded', variant_id: 'variant_123', quantity: 1 },
        }))
    })

    it('loads the cart first when adding a line item before any load started', async () => {
        loadCartMock.mockResolvedValueOnce({ cart: cart({ id: 'cart_loaded' }) })
        $fetchMock.mockResolvedValueOnce({ cart: cart({ id: 'cart_loaded' }) })
        const store = await createCartStore()

        await store.addLineItem(variant())

        expect(loadCartMock).toHaveBeenCalledWith('/api/cart/cart', expect.anything())
        expect($fetchMock).toHaveBeenCalledWith('/api/cart/line-items', expect.objectContaining({
            body: { cartId: 'cart_loaded', variant_id: 'variant_123', quantity: 1 },
        }))
    })

    it('rejects unavailable or out-of-stock variants', async () => {
        const store = await createCartStore()
        store.cart.value = cart()

        await expect(store.addLineItem(variant({ id: null }))).rejects.toThrow('This product option is unavailable.')
        await expect(store.addLineItem(variant({ inventory_quantity: 0 }))).rejects.toThrow('This product option is currently out of stock.')
        expect($fetchMock).not.toHaveBeenCalled()
    })

    it('adds new line items', async () => {
        const updatedCart = cart({ id: 'cart_updated' })
        $fetchMock.mockResolvedValueOnce({ success: true, cart: updatedCart })
        const store = await createCartStore()
        store.cart.value = cart({ id: 'cart_123', items: [] })
        store.recoveryMessage.value = 'Cart was recovered'

        await store.addLineItem(variant(), 2)

        expect($fetchMock).toHaveBeenCalledWith('/api/cart/line-items', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: {
                cartId: 'cart_123',
                variant_id: 'variant_123',
                quantity: 2,
            },
            signal: undefined,
        })
        expect(store.cart.value).toEqual(updatedCart)
        expect(store.recoveryMessage.value).toBeNull()
    })

    it('sets a line item quantity without checking stock', async () => {
        const updatedCart = cart({ id: 'cart_updated' })
        $fetchMock.mockResolvedValueOnce({ success: true, cart: updatedCart })
        const store = await createCartStore()
        store.cart.value = cart({
            id: 'cart_123',
            items: [lineItem('item_123', 'variant_123', 3)] as MedusaCart['items'],
        })
        store.recoveryMessage.value = 'Cart was recovered'

        await store.setLineItemQuantity('item_123', 5)

        expect($fetchMock).toHaveBeenCalledWith('/api/cart/line-items/cart_123/item_123', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: { quantity: 5 },
            signal: undefined,
        })
        expect(store.cart.value).toEqual(updatedCart)
        expect(store.recoveryMessage.value).toBeNull()
    })

    it('rejects line item quantity changes when the cart is not ready', async () => {
        const store = await createCartStore()

        await expect(store.setLineItemQuantity('item_123', 2)).rejects.toThrow('Cart is not ready yet. Please try again.')
        expect($fetchMock).not.toHaveBeenCalled()
    })

    it('adds quantity to existing line items during add-to-cart flows', async () => {
        $fetchMock.mockResolvedValueOnce({ success: true, cart: cart() })
        const store = await createCartStore()
        store.cart.value = cart({
            id: 'cart_123',
            items: [lineItem('item_123', 'variant_123', 3)] as MedusaCart['items'],
        })

        await store.addLineItem(variant(), 2)

        expect($fetchMock).toHaveBeenCalledWith(
            '/api/cart/line-items/cart_123/item_123',
            expect.objectContaining({
                body: {
                    variant_id: 'variant_123',
                    quantity: 5,
                },
            })
        )
    })

    it('ignores temporary line items when deciding whether to add or update', async () => {
        $fetchMock.mockResolvedValueOnce({ success: true, cart: cart() })
        const store = await createCartStore()
        store.cart.value = cart({
            id: 'cart_123',
            items: [lineItem('temp-123', 'variant_123', 1)] as MedusaCart['items'],
        })

        await store.addLineItem(variant(), 1)

        expect($fetchMock).toHaveBeenCalledWith('/api/cart/line-items', expect.any(Object))
    })

    it('throws API errors when line item mutation fails', async () => {
        $fetchMock.mockRejectedValueOnce(new Error('Selected quantity is unavailable'))
        const store = await createCartStore()
        store.cart.value = cart()

        await expect(store.addLineItem(variant())).rejects.toThrow('Selected quantity is unavailable')
    })

    it('reloads the cart after a failed add, which the server may have applied, so a second try does not add it twice', async () => {
        $fetchMock.mockRejectedValueOnce(new Error('timeout'))
        loadCartMock.mockResolvedValueOnce({ cart: cart({ items: [lineItem('item_123', 'variant_123', 1)] as MedusaCart['items'] }) })
        const store = await createCartStore()
        store.cart.value = cart()

        await expect(store.addLineItem(variant())).rejects.toThrow('timeout')

        expect(store.itemCount.value).toBe(1)
    })

    it('loads the cart when the server made the change but could not read the cart back', async () => {
        const serverCart = cart({ items: [lineItem('item_123', 'variant_123', 1)] as MedusaCart['items'] })
        $fetchMock.mockResolvedValueOnce({ success: true, cart: null })
        loadCartMock.mockResolvedValueOnce({ cart: serverCart })
        const store = await createCartStore()
        store.cart.value = cart()

        await store.addLineItem(variant())

        expect(store.cart.value).toEqual(serverCart)
    })

    it('drops a queued line item update whose signal was aborted before its turn', async () => {
        let releaseFirst!: () => void
        $fetchMock.mockImplementationOnce(() => new Promise((resolve) => {
            releaseFirst = () => resolve({ success: true, cart: cart() })
        }))
        const store = await createCartStore()
        store.cart.value = cart()
        const controller = new AbortController()

        const first = store.addLineItem(variant({ id: 'variant_first' }))
        const second = store.addLineItem(variant({ id: 'variant_second' }), 1, { signal: controller.signal })
        await vi.waitFor(() => expect($fetchMock).toHaveBeenCalledTimes(1))
        controller.abort()
        releaseFirst()

        await first
        await expect(second).rejects.toThrow()
        expect($fetchMock).toHaveBeenCalledTimes(1)
    })

    it('reloads the cart when a sent line item update is aborted', async () => {
        const controller = new AbortController()
        $fetchMock.mockImplementationOnce(() => {
            controller.abort()
            return Promise.reject(new Error('aborted'))
        })
        const serverCart = cart({ id: 'cart_123', items: [lineItem('item_123', 'variant_123', 1)] as MedusaCart['items'] })
        loadCartMock.mockResolvedValueOnce({ cart: serverCart })
        const store = await createCartStore()
        store.cart.value = cart()

        await expect(store.addLineItem(variant(), 1, { signal: controller.signal })).rejects.toThrow('aborted')

        expect(store.cart.value).toEqual(serverCart)
    })

    it('removes line items and stores recovery messages', async () => {
        const recoveredCart = cart({ id: 'cart_recovered' })
        $fetchMock.mockResolvedValueOnce({
            success: true,
            recovered: true,
            recoveryMessage: 'Some unavailable items were removed.',
            cart: recoveredCart,
        })
        const store = await createCartStore()
        store.cart.value = cart({ id: 'cart_123' })

        await store.removeLineItem('item_123')

        expect($fetchMock).toHaveBeenCalledWith('/api/cart/line-items/delete/cart_123/item_123', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
        })
        expect(store.cart.value).toEqual(recoveredCart)
        expect(store.recoveryMessage.value).toBe('Some unavailable items were removed.')
    })

    it('uses parent cart from remove responses and clears stale recovery messages', async () => {
        const parentCart = cart({ id: 'cart_parent' })
        $fetchMock.mockResolvedValueOnce({
            success: true,
            recovered: false,
            cart: {
                ...cart({ id: 'cart_child' }),
                parent: parentCart,
            },
        })
        const store = await createCartStore()
        store.cart.value = cart({ id: 'cart_123' })
        store.recoveryMessage.value = 'Previous recovery message'

        await store.removeLineItem('item_123')

        expect(store.cart.value).toEqual(parentCart)
        expect(store.recoveryMessage.value).toBeNull()
    })

    it('does not call delete endpoint when cart has no id', async () => {
        const store = await createCartStore()

        await store.removeLineItem('item_123')

        expect($fetchMock).not.toHaveBeenCalled()
    })

    it('rejects remove failures and keeps the cart unchanged', async () => {
        const store = await createCartStore()
        const existingCart = cart({ id: 'cart_123' })
        store.cart.value = existingCart
        $fetchMock.mockRejectedValueOnce(new Error('Network failed'))

        await expect(store.removeLineItem('item_123')).rejects.toThrow('Network failed')

        expect(store.cart.value).toEqual(existingCart)
    })

    it('rejects failed remove requests and keeps the cart', async () => {
        const store = await createCartStore()
        const existingCart = cart({ id: 'cart_123' })
        store.cart.value = existingCart
        $fetchMock.mockRejectedValueOnce(new Error('Line item not found.'))

        await expect(store.removeLineItem('item_123')).rejects.toThrow('Line item not found.')

        expect(store.cart.value).toEqual(existingCart)
    })

    it('marks the cart as updating while queued mutations are running', async () => {
        let resolveFirstRequest: (value: { success: boolean, cart: MedusaCart }) => void = () => {}
        $fetchMock.mockImplementationOnce(
            () =>
                new Promise((resolve) => {
                    resolveFirstRequest = resolve
                })
        )
        $fetchMock.mockResolvedValueOnce({ success: true, cart: cart({ id: 'cart_second' }) })

        const store = await createCartStore()
        store.cart.value = cart({ id: 'cart_123' })

        const firstMutation = store.addLineItem(variant({ id: 'variant_first' }))
        const secondMutation = store.addLineItem(variant({ id: 'variant_second' }))

        await vi.waitFor(() => expect(store.isUpdatingCart.value).toBe(true))
        expect($fetchMock).toHaveBeenCalledTimes(1)

        resolveFirstRequest({ success: true, cart: cart({ id: 'cart_first' }) })
        await firstMutation
        await vi.waitFor(() => expect($fetchMock).toHaveBeenCalledTimes(2))

        await secondMutation

        expect(store.isUpdatingCart.value).toBe(false)
        expect(store.cart.value?.id).toBe('cart_second')
    })
})
