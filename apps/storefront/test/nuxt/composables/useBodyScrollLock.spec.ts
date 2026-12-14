import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, ref } from 'vue'

import { useBodyScrollLock } from '~/composables/shared/useBodyScrollLock'
import { flushNuxtUpdates } from "~~/test/utils/async"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

// Two overlays that lock the page independently, such as a dialog opened from a drawer.
const TwoLocks = defineComponent({
    setup() {
        const first = ref<boolean>(false)
        const second = ref<boolean>(false)
        useBodyScrollLock(first)
        useBodyScrollLock(second)

        return { first, second }
    },
    template: '<div />'
})

describe('useBodyScrollLock', () => {
    afterEach(() => {
        cleanupMountedWrappers()
        vi.restoreAllMocks()
        document.body.removeAttribute('style')
    })

    it('keeps the page locked until every overlay has released it, then restores the scroll position', async () => {
        const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
        vi.spyOn(window, 'scrollY', 'get').mockReturnValue(600)
        const wrapper = trackWrapper(await mountSuspended(TwoLocks))
        const vm = wrapper.vm as unknown as { first: boolean; second: boolean }

        vm.first = true
        vm.second = true
        await flushNuxtUpdates()
        expect(document.body.style.position).toBe('fixed')
        expect(document.body.style.top).toBe('-600px')

        vm.second = false
        await flushNuxtUpdates()
        expect(document.body.style.position).toBe('fixed')
        expect(scrollTo).not.toHaveBeenCalled()

        vm.first = false
        await flushNuxtUpdates()
        expect(document.body.style.position).toBe('')
        expect(document.body.style.overflow).toBe('')
        expect(scrollTo).toHaveBeenCalledWith({ top: 600, behavior: 'instant' })
    })

    it('releases its lock when the component unmounts while still locked', async () => {
        vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
        const wrapper = trackWrapper(await mountSuspended(TwoLocks))
        ;(wrapper.vm as unknown as { first: boolean }).first = true
        await flushNuxtUpdates()

        cleanupMountedWrappers()

        expect(document.body.style.position).toBe('')
    })
})
