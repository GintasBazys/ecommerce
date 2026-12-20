import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it } from 'vitest'

import CategoryPageHeader from '~/components/Category/CategoryPageHeader.vue'
import { cleanupMountedWrappers, trackWrapper } from '~~/test/utils/dom'

describe('CategoryPageHeader', () => {
    afterEach(() => {
        cleanupMountedWrappers()
    })

    function mountHeader(parentLink: { id: string; label: string; to: string; imageUrl?: string | null } | null) {
        return mountSuspended(CategoryPageHeader, {
            props: {
                breadcrumbItems: [{ label: 'Home', to: '/' }, ...(parentLink ? [{ label: parentLink.label, to: parentLink.to }] : []), { label: 'T-shirts' }],
                title: 'T-shirts',
                description: '',
                image: '/images/hero-premium.jpg',
                parentLink,
                childLinks: [{ id: 'pcat_v', label: 'V-necks', to: '/category/v-necks', imageUrl: null }],
            },
        })
    }

    it('links back to the parent category and down to the subcategories', async () => {
        const wrapper = trackWrapper(await mountHeader({ id: 'pcat_shirts', label: 'Shirts', to: '/category/shirts', imageUrl: null }))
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
