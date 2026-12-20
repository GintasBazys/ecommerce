import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { CartDTO, CustomerDTO, RegionDTO } from '@medusajs/types'

import { clearNuxtData } from '#app'
import BaseHeader from '~/components/Header/BaseHeader.vue'
import { useCartStore } from '~/stores/cart'
import { useCustomerStore } from '~/stores/customer'
import { useProductStore } from '~/stores/product'
import { useRegionStore } from '~/stores/region'
import { flushNuxtUpdates } from "~~/test/utils/async"
import { cleanupDocumentBody, cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

type AnnouncementMessage = {
    id: string
    message: string
    link_url?: string | null
    is_active: boolean
    starts_at?: string | null
    ends_at?: string | null
    sort_order: number
}

type AnnouncementBarResponse = {
    announcement_messages: AnnouncementMessage[]
}

type HeaderStoreOptions = {
    cartQuantity?: number
    signedIn?: boolean
}

let announcementResponse: AnnouncementBarResponse = {
    announcement_messages: []
}

registerEndpoint('/api/announcement-bar/messages', () => announcementResponse)

function seedHeaderStores(options: HeaderStoreOptions = {}): void {
    const productStore = useProductStore()
    productStore.categories = [
        {
            id: 'cat_new_arrivals',
            handle: 'new-arrivals',
            name: 'New arrivals',
            imageUrl: 'https://example.com/new-arrivals.jpg'
        },
        {
            id: 'cat_accessories',
            handle: 'accessories',
            name: 'Accessories'
        }
    ]

    const regionStore = useRegionStore()
    regionStore.regions = [
        {
            id: 'reg_eu',
            countries: [
                {
                    iso_2: 'lt',
                    display_name: 'Lithuania'
                },
                {
                    iso_2: 'de',
                    display_name: 'Germany'
                }
            ]
        }
    ] as RegionDTO[]
    regionStore.regionStoreId = 'reg_eu'
    regionStore.selectedCountryCode = 'lt'
    regionStore.status = 'ready'

    const cartStore = useCartStore()
    cartStore.cart = {
        id: 'cart_1',
        items: [
            {
                id: 'item_1',
                quantity: options.cartQuantity ?? 3
            }
        ]
    } as CartDTO

    const customerStore = useCustomerStore()
    customerStore.setCustomer(options.signedIn ? ({ id: 'cus_1' } as CustomerDTO) : null)
}

async function mountHeader(options: { attachTo?: HTMLElement } = {}) {
    clearNuxtData('announcement-bar-messages')

    return trackWrapper(await mountSuspended(BaseHeader, {
        route: '/',
        ...options
    }))
}

describe('BaseHeader', () => {
    beforeEach(() => {
        announcementResponse = {
            announcement_messages: []
        }

        seedHeaderStores()
    })

    afterEach(() => {
        cleanupMountedWrappers()
        cleanupDocumentBody()
        document.documentElement.style.removeProperty('--site-header-offset')
    })

    it('renders the commerce logo and primary navigation links', async () => {
        const wrapper = await mountHeader()

        expect(wrapper.find('img[alt="Medusa Commerce"]').exists()).toBe(true)
        expect(wrapper.get('a[href="/category/all-products"]').text()).toContain('All products')
        expect(wrapper.get('a[href="/special-offers"]').text()).toContain('Special offers')
    })

    it('renders category links inside the catalog dropdown', async () => {
        const wrapper = await mountHeader()

        expect(wrapper.find('a[href="/category/new-arrivals"]').exists()).toBe(false)

        await wrapper.get('button[aria-controls="catalog-menu"]').trigger('click')
        await flushNuxtUpdates()

        expect(wrapper.get('#catalog-menu').text()).toContain('Shop by category')
        expect(wrapper.get('a[href="/category/new-arrivals"]').text()).toContain('New arrivals')
        expect(wrapper.get('a[href="/category/accessories"]').text()).toContain('Accessories')
    })

    it('shows one card for a hovered category without subcategories', async () => {
        const wrapper = await mountHeader()

        await wrapper.get('button[aria-controls="catalog-menu"]').trigger('click')
        await flushNuxtUpdates()

        const menu = wrapper.get('#catalog-menu')
        const linkCount = (handle: string) => menu.findAll(`a[href="/category/${handle}"]`).length
        // The left list item and the one card; the other top-level categories are not repeated as tiles.
        expect(menu.text()).toContain('View all in New arrivals')
        expect(linkCount('new-arrivals')).toBe(2)
        expect(linkCount('accessories')).toBe(1)

        await menu.get('ul[aria-label="Product categories"] a[href="/category/accessories"]').trigger('mouseenter')
        expect(menu.text()).toContain('View all in Accessories')
        expect(linkCount('new-arrivals')).toBe(1)
        expect(linkCount('accessories')).toBe(2)
    })

    it('shows the category initial when a menu image fails to load', async () => {
        const wrapper = await mountHeader()

        await wrapper.get('button[aria-controls="catalog-menu"]').trigger('click')
        await flushNuxtUpdates()

        const card = wrapper.findAll('#catalog-menu a[href="/category/new-arrivals"]')[1]!
        await card.get('img').trigger('error')

        expect(card.find('img').exists()).toBe(false)
        expect(card.get('[aria-hidden="true"]').text()).toBe('N')
    })

    it('shows subcategories of the hovered top-level category in the mega menu', async () => {
        const productStore = useProductStore()
        productStore.categories = [
            { id: 'cat_women', handle: 'women', name: 'Women', parentId: null },
            { id: 'cat_men', handle: 'men', name: 'Men', parentId: null },
            { id: 'cat_coats', handle: 'coats', name: 'Coats', parentId: 'cat_women' },
            { id: 'cat_shirts', handle: 'shirts', name: 'Shirts', parentId: 'cat_men' }
        ]
        const wrapper = await mountHeader()

        await wrapper.get('button[aria-controls="catalog-menu"]').trigger('click')
        await flushNuxtUpdates()

        const menu = wrapper.get('#catalog-menu')
        expect(menu.get('ul[aria-label="Product categories"]').text()).not.toContain('Coats')
        expect(menu.text()).toContain('View all in Women')
        expect(menu.find('a[href="/category/coats"]').exists()).toBe(true)
        expect(menu.find('a[href="/category/shirts"]').exists()).toBe(false)

        await menu.get('ul[aria-label="Product categories"] a[href="/category/men"]').trigger('mouseenter')
        expect(menu.find('a[href="/category/shirts"]').exists()).toBe(true)
        expect(menu.find('a[href="/category/coats"]').exists()).toBe(false)
    })

    it('closes the catalog menu with the Escape key', async () => {
        const wrapper = await mountHeader()

        await wrapper.get('button[aria-controls="catalog-menu"]').trigger('click')
        await flushNuxtUpdates()
        expect(wrapper.find('#catalog-menu').exists()).toBe(true)

        await wrapper.get('#catalog-menu').trigger('keydown', { key: 'Escape' })
        await flushNuxtUpdates()

        expect(wrapper.find('#catalog-menu').exists()).toBe(false)
    })

    it('shows the shipping country as a button that opens the country dialog', async () => {
        const wrapper = await mountHeader()
        const button = wrapper.findAll('button[aria-haspopup="dialog"]').find((candidate) => candidate.text().includes('Ship to'))

        if (!button) {
            throw new Error('Shipping country button was not found')
        }

        expect(button.text()).toContain('Ship to')
        expect(button.text()).toContain('Lithuania')
        expect(wrapper.find('select#country-select').exists()).toBe(false)

        await button.trigger('click')

        // The dialog is an async component, so wait for it to load.
        await vi.waitFor(() => expect(document.body.textContent).toContain('Choose your shipping country'))
    })

    it('shows a capped cart quantity badge', async () => {
        seedHeaderStores({ cartQuantity: 120 })

        const wrapper = await mountHeader()

        const cartLink = wrapper.get('a[href="/cart"]')

        expect(cartLink.text()).toContain('99+')
        // The badge is decorative; the count is part of the link's accessible name.
        expect(cartLink.attributes('aria-label')).toBe('Cart, 99+ items')
    })

    it('returns focus to the catalog toggle when Escape closes the menu', async () => {
        // Attached to the document so its elements can take focus.
        const wrapper = await mountHeader({ attachTo: document.body.appendChild(document.createElement('div')) })
        const toggle = wrapper.get('button[aria-controls="catalog-menu"]')

        await toggle.trigger('click')
        const firstLink = wrapper.get('#catalog-menu a')
        ;(firstLink.element as HTMLElement).focus()
        // Sent from the focused link, as a browser would.
        await firstLink.trigger('keydown', { key: 'Escape' })

        expect(wrapper.find('#catalog-menu').exists()).toBe(false)
        expect(document.activeElement).toBe(toggle.element)
    })

    it('shows the account link when a customer is signed in', async () => {
        seedHeaderStores({ signedIn: true })

        const wrapper = await mountHeader()

        expect(wrapper.get('a[href="/account"]').text()).toContain('Profile')
        expect(wrapper.find('a[href="/signin"]').exists()).toBe(false)
    })

    it('renders announcement messages from the API without dismiss controls', async () => {
        announcementResponse = {
            announcement_messages: [
                {
                    id: 'ann_1',
                    message: 'Free delivery on orders over 50 EUR',
                    link_url: '/special-offers',
                    is_active: true,
                    sort_order: 1
                }
            ]
        }

        const wrapper = await mountHeader()

        expect(wrapper.text()).toContain('Free delivery on orders over 50 EUR')
        expect(wrapper.find('a[href="/special-offers"]').text()).toContain('Free delivery on orders over 50 EUR')
        expect(wrapper.text()).not.toContain('Dismiss announcement bar')
        expect(wrapper.text()).not.toContain('Previous announcement')
        expect(wrapper.text()).not.toContain('Next announcement')
    })

    it('automatically loops through multiple announcement messages', async () => {
        vi.useFakeTimers()

        announcementResponse = {
            announcement_messages: [
                {
                    id: 'ann_1',
                    message: 'Free delivery on orders over 50 EUR',
                    is_active: true,
                    sort_order: 1
                },
                {
                    id: 'ann_2',
                    message: 'Members save more this week',
                    is_active: true,
                    sort_order: 2
                }
            ]
        }

        try {
            const wrapper = await mountHeader()

            expect(wrapper.text()).toContain('Free delivery on orders over 50 EUR')

            vi.advanceTimersByTime(5000)
            await flushNuxtUpdates()

            // Short messages stay readable for 7 seconds before the next one.
            expect(wrapper.text()).toContain('Free delivery on orders over 50 EUR')

            vi.advanceTimersByTime(2000)
            await flushNuxtUpdates()

            expect(wrapper.text()).toContain('Members save more this week')

            vi.advanceTimersByTime(7000)
            await flushNuxtUpdates()

            expect(wrapper.text()).toContain('Free delivery on orders over 50 EUR')
        } finally {
            vi.useRealTimers()
        }
    })
})
