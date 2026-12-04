
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'

import type { CategoryListingFilterState } from '../../../app/composables/category/useCategoryListingFilters'
import type { CategoryPriceRange, CategoryProductsFacets } from '../../../app/types/category-listing'
import type { ProductCategoryDTO } from '@medusajs/types'

const regionStatus = ref<'idle' | 'loading' | 'ready' | 'error'>('error')
const currentLocale = ref<'en' | 'lt'>('en')
let fetchMock: ReturnType<typeof vi.fn>

function filters(): CategoryListingFilterState {
    return {
        sortOption: ref('-created_at'),
        selectedChildCategoryIds: ref([]),
        selectedCollectionIds: ref([]),
        selectedTypeIds: ref([]),
        selectedTagIds: ref([]),
        selectedMinPrice: ref(null),
        selectedMaxPrice: ref(null),
        inStockOnly: ref(false),
    }
}

describe('useCategoryProductsFetch regional guards', () => {
    beforeEach(() => {
        vi.resetModules()
        regionStatus.value = 'error'
        currentLocale.value = 'en'
        fetchMock = vi.fn()
        vi.stubGlobal('ref', ref)
        vi.stubGlobal('computed', computed)
        vi.stubGlobal('$fetch', fetchMock)
        vi.stubGlobal('useRegionStore', () => ({ status: regionStatus }))
        vi.stubGlobal('useLocaleStore', () => ({ currentLocale }))
        vi.stubGlobal('storeToRefs', (store: object) => store)
    })

    it('shows regional unavailability instead of requesting or rendering valid empty results', async () => {
        const { useCategoryProductsFetch } = await import('../../../app/composables/category/useCategoryProductsFetch')
        const state = useCategoryProductsFetch({
            category: ref({ id: 'pcat_123' } as ProductCategoryDTO),
            isAllProductsPage: computed(() => false),
            regionStoreId: ref(null),
            selectedCountryCode: ref(null),
            currentPage: computed(() => 1),
            totalCount: ref(0),
            limit: 12,
            filters: filters(),
            facets: ref<CategoryProductsFacets>({ categories: [], collections: [], types: [], tags: [] }),
            priceRange: ref<CategoryPriceRange>({ min: null, max: null, currencyCode: null }),
            syncRouteToPage: vi.fn(),
        })

        await state.fetchProducts()

        expect(fetchMock).not.toHaveBeenCalled()
        expect(state.regionUnavailable.value).toBe(true)
        expect(state.errorRef.value).toContain('We could not load delivery countries and regional prices')
    })

    it('keeps the newest listing response when requests finish out of order', async () => {
        regionStatus.value = 'ready'
        const responses: Array<(_value: { products: { id: string }[]; count: number; facets: CategoryProductsFacets; priceRange: CategoryPriceRange }) => void> = []
        fetchMock.mockImplementation(
            () => new Promise((resolve) => responses.push(resolve))
        )

        const selectedFilters = filters()
        const { useCategoryProductsFetch } = await import('../../../app/composables/category/useCategoryProductsFetch')
        const state = useCategoryProductsFetch({
            category: ref({ id: 'pcat_123' } as ProductCategoryDTO),
            isAllProductsPage: computed(() => false),
            regionStoreId: ref('reg_123'),
            selectedCountryCode: ref('lt'),
            currentPage: computed(() => 1),
            totalCount: ref(0),
            limit: 12,
            filters: selectedFilters,
            facets: ref<CategoryProductsFacets>({ categories: [], collections: [], types: [], tags: [] }),
            priceRange: ref<CategoryPriceRange>({ min: null, max: null, currencyCode: null }),
            syncRouteToPage: vi.fn(),
        })

        const firstRequest = state.fetchProducts('initial')
        const firstSignal: AbortSignal = fetchMock.mock.calls[0]![1].signal
        selectedFilters.sortOption.value = 'price_asc'
        const latestRequest = state.fetchProducts('sort')
        expect(firstSignal.aborted).toBe(true)
        const latestFacets: CategoryProductsFacets = { categories: [], collections: [], types: [], tags: [] }

        responses[1]!({
            products: [{ id: 'newest' }],
            count: 1,
            facets: latestFacets,
            priceRange: { min: 1, max: 2, currencyCode: 'eur' }
        })
        await latestRequest
        responses[0]!({
            products: [{ id: 'stale' }],
            count: 99,
            facets: { categories: [], collections: [], types: [], tags: [] },
            priceRange: { min: 0, max: 99, currencyCode: 'eur' }
        })
        await firstRequest

        expect(state.products.value).toEqual([{ id: 'newest' }])
        expect(state.totalCount.value).toBe(1)
        expect(state.loadingRef.value).toBe(false)
    })
})
