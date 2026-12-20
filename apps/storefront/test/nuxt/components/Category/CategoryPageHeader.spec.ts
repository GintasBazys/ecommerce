import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it } from 'vitest'

import type { NavigationCategory } from '~/types/navigation'

import CategoryPageHeader from '~/components/Category/CategoryPageHeader.vue'
import { cleanupMountedWrappers, trackWrapper } from '~~/test/utils/dom'

describe('CategoryPageHeader', () => {
    afterEach(() => {
        cleanupMountedWrappers()
    })

    function mountHeader(parentCategory: NavigationCategory | null) {
        return mountSuspended(CategoryPageHeader, {
            props: {
                breadcrumbItems: [{ label: 'Home', to: '/' }, { label: 'T-shirts' }],
                title: 'T-shirts',
                description: '',
                image: '/images/hero-premium.jpg',
                parentCategory,
                childCategories: [{ id: 'pcat_v', name: 'V-necks', handle: 'v-necks', imageUrl: null, parentId: 'pcat_t' }],
            },
        })
    }

    it('links back to the parent category and down to the subcategories', async () => {
        const wrapper = trackWrapper(await mountHeader({ id: 'pcat_shirts', name: 'Shirts', handle: 'shirts', imageUrl: null, parentId: null }))
        const links = wrapper.findAll('nav[aria-label="Related categories"] a')

        expect(links.map((link) => link.attributes('href'))).toEqual(['/category/shirts', '/category/v-necks'])
        expect(links[0]?.attributes('aria-label')).toBe('Back to Shirts')
        expect(links[1]?.attributes('aria-label')).toBeUndefined()
        expect(wrapper.text()).toContain('Shirts')
    })

    it('shows only the subcategories on a top-level category', async () => {
        const wrapper = trackWrapper(await mountHeader(null))

        expect(wrapper.findAll('nav[aria-label="Related categories"] a').map((link) => link.attributes('href'))).toEqual(['/category/v-necks'])
    })
})
