import { describe, expect, it, vi } from 'vitest'
import { computed, effectScope, nextTick, reactive, ref, watch } from 'vue'

import { useCategoryListing } from '../../../app/composables/category/useCategoryListing'
import { flushNuxtUpdates } from '../../utils/async'

import type { LocationQuery, LocationQueryRaw } from 'vue-router'

describe('useCategoryListing route navigation', () => {
    it('restores filters and page without rewriting the URL or fetching twice', async () => {
        const route = reactive<{ params: { slug: string }; query: LocationQuery }>({
            params: { slug: 'all-products' },
            query: { page: '3', sort: 'title', tags: 'tag_a' },
        })
        const replace = vi.fn(async ({ query }: { query: LocationQueryRaw }) => {
            route.query = query as LocationQuery
            await nextTick()
        })
        const fetchMock = vi.fn().mockResolvedValue({ products: [], count: 48, facets: {} })
        vi.stubGlobal('useRoute', () => route)
        vi.stubGlobal('useRouter', () => ({ replace }))
        vi.stubGlobal('useRegionStore', () => ({ status: ref('ready') }))
        vi.stubGlobal('useLocaleStore', () => ({ currentLocale: ref('en') }))
        vi.stubGlobal('storeToRefs', (store: object) => store)
        vi.stubGlobal('ref', ref)
        vi.stubGlobal('computed', computed)
        vi.stubGlobal('watch', watch)
        vi.stubGlobal('nextTick', nextTick)
        vi.stubGlobal('$fetch', fetchMock)

        const scope = effectScope()
        const listing = scope.run(() => useCategoryListing({
            category: ref(null),
            isAllProductsPage: computed(() => true),
            regionStoreId: ref('reg_123'),
            selectedCountryCode: ref('lt'),
        }))!

        try {
            await listing.applyQueryStateFromRoute(route.query)
            await listing.fetchProducts()

            listing.sortOption.value = 'price_asc'
            listing.selectedTagIds.value = ['tag_b']
            await flushNuxtUpdates()
            expect(replace).toHaveBeenCalledTimes(1)
            expect(fetchMock).toHaveBeenCalledTimes(2)
            expect(fetchMock).toHaveBeenLastCalledWith('/api/products/category-products', expect.objectContaining({
                query: expect.objectContaining({ offset: 0, order: 'price_asc', tag_ids: 'tag_b' }),
            }))

            route.query = { page: '3', sort: 'title', tags: 'tag_a' }
            await flushNuxtUpdates()
            expect(replace).toHaveBeenCalledTimes(1)
            expect(fetchMock).toHaveBeenCalledTimes(3)
            expect(fetchMock).toHaveBeenLastCalledWith('/api/products/category-products', expect.objectContaining({
                query: expect.objectContaining({ offset: 24, order: 'title', tag_ids: 'tag_a' }),
            }))
            expect(listing.selectedTagIds.value).toEqual(['tag_a'])

            route.query = { ...route.query, utm_source: 'newsletter' }
            await flushNuxtUpdates()
            expect(fetchMock).toHaveBeenCalledTimes(3)
        } finally {
            scope.stop()
        }
    })
})
