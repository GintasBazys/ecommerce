import { describe, expect, it, vi } from 'vitest'

import { useNuxtApp } from '#app'
import initApp, { hasReadyRegionalContext } from '~/plugins/init-app'
import { useCartStore } from '~/stores/cart'
import { useRegionStore } from '~/stores/region'
import { useWishlistStore } from '~/stores/wishlist'

const REGION_ERROR_MESSAGE = 'Regional pricing is temporarily unavailable.'

describe('init-app regional hydration', () => {
    it('preserves an SSR regional failure and blocks dependent initialization after hydration', async () => {
        const nuxtApp = useNuxtApp()
        const regionStore = await nuxtApp.runWithContext(() => useRegionStore())
        regionStore.status = 'error'
        regionStore.errorMessage = REGION_ERROR_MESSAGE

        try {
            const hydratedState = JSON.parse(JSON.stringify(regionStore.$state)) as typeof regionStore.$state

            expect(hydratedState).toMatchObject({
                status: 'error',
                errorMessage: REGION_ERROR_MESSAGE,
                regionStoreId: null,
            })
            expect(hasReadyRegionalContext(hydratedState)).toBe(false)
        } finally {
            regionStore.status = 'idle'
            regionStore.errorMessage = null
            regionStore.regionStoreId = null
            regionStore.selectedCountryCode = null
            regionStore.regions = []
        }
    })

    it('loads the wishlist, but not the cart, when the region failed', async () => {
        const nuxtApp = useNuxtApp()
        const regionStore = useRegionStore()
        const loadCart = vi.spyOn(useCartStore(), 'loadCart').mockResolvedValue(undefined)
        const loadWishlist = vi.spyOn(useWishlistStore(), 'loadWishlist').mockResolvedValue(undefined)
        regionStore.status = 'error'

        try {
            await nuxtApp.runWithContext(() => initApp.setup?.(nuxtApp))

            // The test app runs the plugin too, so there can be more than one call.
            await vi.waitFor(() => expect(loadWishlist).toHaveBeenCalled())
            expect(loadCart).not.toHaveBeenCalled()
        } finally {
            regionStore.status = 'idle'
            vi.restoreAllMocks()
        }
    })
})
