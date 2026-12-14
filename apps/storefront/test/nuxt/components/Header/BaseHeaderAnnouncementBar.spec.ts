import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { AnnouncementMessage } from '~/types/navigation'

import BaseHeaderAnnouncementBar from '~/components/Header/BaseHeaderAnnouncementBar.vue'
import { flushNuxtUpdates } from "~~/test/utils/async"
import { cleanupDocumentBody, cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

const messages: AnnouncementMessage[] = [
    { id: 'first', message: 'Free shipping', link_url: '/shipping', is_active: true, sort_order: 0 },
    { id: 'second', message: 'New arrivals', link_url: '/new', is_active: true, sort_order: 1 }
]

async function mountBar() {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const wrapper = trackWrapper(
        await mountSuspended(BaseHeaderAnnouncementBar, { props: { messages }, attachTo: document.body.appendChild(document.createElement('div')) })
    )
    await flushNuxtUpdates()

    return wrapper
}

// Just longer than a short message is shown for, so one rotation is due.
async function waitPastRotation(): Promise<void> {
    await vi.advanceTimersByTimeAsync(7_500)
    await flushNuxtUpdates()
}

describe('BaseHeaderAnnouncementBar', () => {
    afterEach(() => {
        vi.useRealTimers()
        cleanupMountedWrappers()
        cleanupDocumentBody()
    })

    it('rotates messages when nothing is paused', async () => {
        const wrapper = await mountBar()

        await waitPastRotation()

        expect(wrapper.text()).toContain('New arrivals')
    })

    it('keeps the message under keyboard focus after the pointer passes over the bar', async () => {
        const wrapper = await mountBar()
        const bar = wrapper.get('[role="region"]')

        await wrapper.get('a').trigger('focusin')
        await bar.trigger('mouseenter')
        await bar.trigger('mouseleave')
        await waitPastRotation()

        expect(wrapper.text()).toContain('Free shipping')
    })
})
