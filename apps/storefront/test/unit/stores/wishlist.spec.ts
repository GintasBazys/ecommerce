
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createSetupStore } from '../../utils/stores'

type WishlistStore = ReturnType<typeof import('../../../app/stores/wishlist').useWishlistStore>

const customerState = {
    isAuthenticated: true,
}

let fetchMock: ReturnType<typeof vi.fn>

async function createWishlistStore(): Promise<WishlistStore> {
    return createSetupStore<WishlistStore>(() => import('../../../app/stores/wishlist'), 'useWishlistStore', {
        useCustomerStore: () => customerState,
    })
}

describe('useWishlistStore', () => {
    beforeEach(() => {
        customerState.isAuthenticated = true
        fetchMock = vi.fn()
        vi.stubGlobal('$fetch', fetchMock)
    })

    it('loads which products are saved', async () => {
        fetchMock.mockResolvedValueOnce({
            wishlist: {
                items: [
                    {
                        id: 'wish_1',
                        customer_id: 'cus_1',
                        product_id: 'prod_1',
                    },
                ],
            },
        })
        const store = await createWishlistStore()

        await store.loadWishlist()

        expect(fetchMock).toHaveBeenCalledWith('/api/wishlist', {
            credentials: 'include',
        })
        expect(store.itemCount.value).toBe(1)
        expect(store.isProductSaved('prod_1')).toBe(true)
    })

    it('does not fetch wishlist when customer is unauthenticated', async () => {
        customerState.isAuthenticated = false
        const store = await createWishlistStore()

        await store.loadWishlist()

        expect(fetchMock).not.toHaveBeenCalled()
        expect(store.items.value).toEqual([])
    })

    it('keeps what it has and says so when loading fails', async () => {
        const failure = new Error('Network failed')
        fetchMock.mockRejectedValueOnce(failure)
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
        const store = await createWishlistStore()
        store.items.value = [
            {
                id: 'wish_stale',
                customer_id: 'cus_1',
                product_id: 'prod_stale',
            },
        ]

        await store.loadWishlist()

        expect(store.isProductSaved('prod_stale')).toBe(true)
        expect(store.loadFailed.value).toBe(true)
        expect(consoleError).toHaveBeenCalledWith('Failed to load wishlist', failure)
    })

    it('silently clears wishlist when the session is unauthenticated', async () => {
        fetchMock.mockRejectedValueOnce({
            statusCode: 401,
            data: {
                statusMessage: 'Sign in to view your wishlist',
            },
        })
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
        const store = await createWishlistStore()
        store.items.value = [
            {
                id: 'wish_stale',
                customer_id: 'cus_1',
                product_id: 'prod_stale',
            },
        ]

        await store.loadWishlist()

        expect(store.items.value).toEqual([])
        expect(consoleError).not.toHaveBeenCalled()
    })

    it('adds products and prepends returned wishlist item', async () => {
        fetchMock.mockResolvedValueOnce({
            wishlist_item: {
                id: 'wish_1',
                customer_id: 'cus_1',
                product_id: 'prod_1',
            },
        })
        const store = await createWishlistStore()

        await store.addProduct('prod_1')

        expect(fetchMock).toHaveBeenCalledWith('/api/wishlist', {
            method: 'POST',
            credentials: 'include',
            body: {
                product_id: 'prod_1',
            },
        })
        expect(store.items.value[0]).toMatchObject({ id: 'wish_1', product_id: 'prod_1' })
    })

    it('does not add a product that is already saved', async () => {
        const store = await createWishlistStore()
        store.items.value = [
            {
                id: 'wish_1',
                customer_id: 'cus_1',
                product_id: 'prod_1',
            },
        ]

        await store.addProduct('prod_1')

        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('marks products as mutating while wishlist mutations are pending', async () => {
        let resolveAdd: (value: { wishlist_item: { id: string, product_id: string } }) => void = () => {}
        fetchMock.mockImplementationOnce(
            () =>
                new Promise((resolve) => {
                    resolveAdd = resolve
                })
        )
        const store = await createWishlistStore()

        const addPromise = store.addProduct('prod_1')

        await vi.waitFor(() => expect(store.isProductMutating('prod_1')).toBe(true))
        resolveAdd({ wishlist_item: { id: 'wish_1', product_id: 'prod_1' } })
        await addPromise

        expect(store.isProductMutating('prod_1')).toBe(false)
    })

    it('toggles an existing product by deleting its wishlist item', async () => {
        fetchMock.mockResolvedValueOnce({
            wishlist_item: {
                id: 'wish_1',
                product_id: 'prod_1',
            },
        })
        const store = await createWishlistStore()

        store.items.value = [
            {
                id: 'wish_1',
                customer_id: 'cus_1',
                product_id: 'prod_1',
            },
        ]

        await expect(store.toggleProduct('prod_1')).resolves.toBe('removed')

        expect(fetchMock).toHaveBeenCalledWith('/api/wishlist/wish_1', {
            method: 'DELETE',
            credentials: 'include',
        })
        expect(store.items.value).toEqual([])
    })

    it('clears wishlist items and mutation state', async () => {
        let resolveAdd: (value: { wishlist_item: { id: string, product_id: string } }) => void = () => {}
        const store = await createWishlistStore()
        store.items.value = [
            {
                id: 'wish_1',
                customer_id: 'cus_1',
                product_id: 'prod_1',
            },
        ]
        fetchMock.mockImplementationOnce(
            () =>
                new Promise((resolve) => {
                    resolveAdd = resolve
                })
        )

        const addPromise = store.addProduct('prod_2')
        await vi.waitFor(() => expect(store.isProductMutating('prod_2')).toBe(true))

        store.clearWishlist()

        expect(store.items.value).toEqual([])
        expect(store.isProductMutating('prod_2')).toBe(false)

        resolveAdd({ wishlist_item: { id: 'wish_2', product_id: 'prod_2' } })
        await addPromise
    })
})
