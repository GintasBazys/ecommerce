import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'

import AppPagination from '~/components/Shared/AppPagination.vue'

describe('AppPagination', () => {
    it('renders crawlable links when given a page href', async () => {
        const wrapper = await mountSuspended(AppPagination, {
            props: { page: 2, totalPages: 3, label: 'Category pagination', pageHref: (page: number) => `/category/rings?page=${page}` }
        })

        expect(wrapper.get('nav').attributes('aria-label')).toBe('Category pagination')
        expect(wrapper.find('button').exists()).toBe(false)
        expect(wrapper.get('a[rel="prev"]').attributes('href')).toBe('/category/rings?page=1')
        expect(wrapper.get('a[rel="next"]').attributes('href')).toBe('/category/rings?page=3')
        expect(wrapper.get('[aria-current="page"]').text()).toBe('2')
    })

    it('renders the same controls as buttons that update the page model without a page href', async () => {
        const wrapper = await mountSuspended(AppPagination, {
            props: { page: 1, totalPages: 3, label: 'Order pages' }
        })

        expect(wrapper.find('a').exists()).toBe(false)
        expect(wrapper.text()).not.toContain('Previous')
        expect(wrapper.get('[aria-current="page"]').element.tagName).toBe('SPAN')

        const next = wrapper.findAll('button').find((button) => button.text().includes('Next'))
        await next?.trigger('click')
        expect(wrapper.emitted('update:page')?.at(-1)).toEqual([2])

        await wrapper.get('button[aria-label="Page 3"]').trigger('click')
        expect(wrapper.emitted('update:page')?.at(-1)).toEqual([3])
        expect(wrapper.get('button[aria-label="Page 1"]').attributes('type')).toBe('button')
    })

    it('moves focus to the new current page after paging in place', async () => {
        const wrapper = await mountSuspended(AppPagination, {
            props: { page: 2, totalPages: 3, label: 'Order pages' },
            attachTo: document.body
        })

        await wrapper.get('button[aria-label="Page 3"]').trigger('click')
        await nextTick()

        expect(document.activeElement?.getAttribute('aria-current')).toBe('page')
        expect(document.activeElement?.textContent?.trim()).toBe('3')
        wrapper.unmount()
    })

    it('renders nothing for a single page', async () => {
        const wrapper = await mountSuspended(AppPagination, { props: { page: 1, totalPages: 1, label: 'Order pages' } })

        expect(wrapper.find('nav').exists()).toBe(false)
    })
})
