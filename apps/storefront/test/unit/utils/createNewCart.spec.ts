import { beforeEach, describe, expect, it, vi } from 'vitest'

const regionState: { status: string; regionStoreId: string | null } = {
    status: 'ready',
    regionStoreId: 'reg_eu/primary',
}

describe('createNewCart', () => {
    beforeEach(() => {
        vi.resetModules()
        regionState.status = 'ready'
        regionState.regionStoreId = 'reg_eu/primary'
        vi.stubGlobal('useRegionStore', () => regionState)
    })

    it('creates a cart for the selected region', async () => {
        const cart = { id: 'cart_123' }
        const fetchMock = vi.fn().mockResolvedValue({ cart })
        const patch = vi.fn()
        vi.stubGlobal('$fetch', fetchMock)
        const { createNewCart } = await import('../../../app/utils/createNewCart')

        await expect(createNewCart({ $patch: patch })).resolves.toEqual(cart)

        expect(patch).toHaveBeenLastCalledWith({ cart })
        expect(fetchMock).toHaveBeenCalledWith(
            '/api/cart/cart',
            expect.objectContaining({ method: 'POST', query: { region_id: 'reg_eu/primary', force_new: '1' } })
        )
    })

    it('does not clear or create a cart before regional context is ready', async () => {
        regionState.status = 'error'
        regionState.regionStoreId = ''
        const fetchMock = vi.fn()
        const patch = vi.fn()
        vi.stubGlobal('$fetch', fetchMock)
        const { createNewCart } = await import('../../../app/utils/createNewCart')

        await expect(createNewCart({ $patch: patch })).resolves.toBeNull()

        expect(fetchMock).not.toHaveBeenCalled()
        expect(patch).not.toHaveBeenCalled()
    })
})
