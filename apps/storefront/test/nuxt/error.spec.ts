import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it } from 'vitest'

import type { NuxtError } from 'nuxt/app'

import ErrorPage from '~/error.vue'
import { cleanupMountedWrappers, trackWrapper } from '~~/test/utils/dom'

describe('fatal error page', () => {
    afterEach(() => {
        cleanupMountedWrappers()
    })

    it('does not render arbitrary status text for 5xx errors and keeps recovery links accessible', async () => {
        const error = {
            status: 502,
            statusCode: 502,
            statusText: 'Upstream token exchange failed for internal-service.local',
            message: 'Sensitive upstream detail'
        } as unknown as NuxtError
        const wrapper = trackWrapper(await mountSuspended(ErrorPage, {
            props: { error },
            route: '/checkout'
        }))

        expect(wrapper.text()).toContain('The storefront is temporarily unavailable. Please try again shortly.')
        expect(wrapper.text()).not.toContain('Upstream token exchange failed')
        expect(wrapper.text()).not.toContain('Sensitive upstream detail')
        expect(wrapper.get('main a[href="/special-offers"]').text()).toContain('Browse offers')
    })

    it('shows the shared not-found screen with the requested path for 404 errors', async () => {
        const error = { statusCode: 404, statusMessage: 'Blog post not found' } as unknown as NuxtError
        const wrapper = trackWrapper(await mountSuspended(ErrorPage, {
            props: { error },
            route: '/blog/missing-post',
        }))

        expect(wrapper.text()).toContain('Page not found')
        expect(wrapper.text()).toContain('/blog/missing-post')
    })
})
