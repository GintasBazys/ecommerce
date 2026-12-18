import { registerEndpoint } from '@nuxt/test-utils/runtime'
import { createError } from 'h3'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { hasReadyRegionalContext } from '~/plugins/init-app'
import { useRegionStore } from '~/stores/region'

// The regions API the store calls through `$api`.
const regionsEndpoint = vi.fn()
registerEndpoint('/api/regions', regionsEndpoint)

describe('regional recovery integration', () => {
    beforeEach(() => {
        regionsEndpoint.mockReset()
    })

    it('preserves an initial failure and accepts one successful manual retry', async () => {
        const regionStore = useRegionStore()
        regionStore.status = 'idle'
        regionStore.errorMessage = null
        regionStore.regionStoreId = null
        regionStore.selectedCountryCode = null
        regionStore.regions = []
        regionsEndpoint.mockImplementation(() => {
            throw createError({ statusCode: 503 })
        })

        await expect(regionStore.fetchRegion()).resolves.toEqual({ success: false })

        const hydratedState = JSON.parse(JSON.stringify(regionStore.$state)) as typeof regionStore.$state
        expect(hydratedState.status).toBe('error')
        expect(hasReadyRegionalContext(hydratedState)).toBe(false)
        expect(regionsEndpoint).toHaveBeenCalled()

        // $fetch retries a failed GET once on its own, so count the manual retry's request alone.
        regionsEndpoint.mockReset()
        regionsEndpoint.mockReturnValueOnce({
            regions: [{ id: 'reg_eu', countries: [{ iso_2: 'LT' }] }],
        })
        await expect(regionStore.fetchRegion()).resolves.toEqual({ success: true })

        expect(regionStore.status).toBe('ready')
        expect(hasReadyRegionalContext(regionStore)).toBe(true)
        expect(regionsEndpoint).toHaveBeenCalledTimes(1)
    })
})
