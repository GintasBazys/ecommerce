import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed } from 'vue'

import { createSetupStore } from '../../utils/stores'

type ProductStore = ReturnType<typeof import('../../../app/stores/product').useProductStore>

const regionState = {
    status: 'ready',
    regionStoreId: 'reg_123',
    selectedCountryCode: 'lt' as string | null,
}

let fetchMock: ReturnType<typeof vi.fn>

async function createProductStore(): Promise<ProductStore> {
    return createSetupStore<ProductStore>(() => import('../../../app/stores/product'), 'useProductStore', {
        useRegionStore: () => regionState,
    })
}

describe('useProductStore regional guards', () => {
    beforeEach(() => {
        regionState.status = 'ready'
        regionState.selectedCountryCode = 'lt'
        fetchMock = vi.fn()
        vi.stubGlobal('$fetch', fetchMock)
        vi.stubGlobal('computed', computed)
    })

    it('does not request products before regional context is ready', async () => {
        regionState.status = 'error'
        const store = await createProductStore()

        await store.fetchData()
        await store.fetchBestSellers()

        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('requires both validated region and country values', async () => {
        regionState.selectedCountryCode = null
        const store = await createProductStore()

        await store.fetchData()
        await store.fetchBestSellers()

        expect(fetchMock).not.toHaveBeenCalled()
    })
})
