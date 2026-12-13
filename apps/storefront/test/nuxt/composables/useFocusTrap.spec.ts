import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, ref, useTemplateRef } from 'vue'

import { useFocusTrap } from '~/composables/shared/useFocusTrap'
import { flushNuxtUpdates } from "~~/test/utils/async"
import { cleanupDocumentBody, cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

// Two overlays that can be open at once, each with its own trap; the second is meant to open over the first.
const TwoTraps = defineComponent({
    setup() {
        const outerOpen = ref<boolean>(false)
        const innerOpen = ref<boolean>(false)
        const outerEscapes = ref<number>(0)
        const innerEscapes = ref<number>(0)

        // The inner trap is set up first, so when one overlay closes as the other opens, the opening one
        // moves focus before the closing one tries to give it back.
        useFocusTrap(useTemplateRef<HTMLElement>('inner'), innerOpen, { onEscape: () => innerEscapes.value++ })
        useFocusTrap(useTemplateRef<HTMLElement>('outer'), outerOpen, { onEscape: () => outerEscapes.value++ })

        return { outerOpen, innerOpen, outerEscapes, innerEscapes }
    },
    template: `
        <button type="button" data-testid="trigger">Trigger</button>
        <div v-if="outerOpen" ref="outer"><button type="button" data-testid="outer-first">Outer first</button><button type="button">Outer last</button></div>
        <div v-if="innerOpen" ref="inner"><button type="button" data-testid="inner-first">Inner first</button><button type="button">Inner last</button></div>
    `
})

async function mountTraps() {
    const wrapper = trackWrapper(await mountSuspended(TwoTraps, { attachTo: document.body.appendChild(document.createElement('div')) }))
    const vm = wrapper.vm as unknown as { outerOpen: boolean; innerOpen: boolean; outerEscapes: number; innerEscapes: number }

    return { wrapper, vm }
}

function pressOnBody(key: string): void {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
}

describe('useFocusTrap', () => {
    afterEach(() => {
        cleanupMountedWrappers()
        cleanupDocumentBody()
    })

    it('lets only the innermost open trap handle keys', async () => {
        const { wrapper, vm } = await mountTraps()

        vm.outerOpen = true
        await flushNuxtUpdates()
        vm.innerOpen = true
        await flushNuxtUpdates()

        expect(document.activeElement).toBe(wrapper.get('[data-testid="inner-first"]').element)

        pressOnBody('Escape')
        expect(vm.innerEscapes).toBe(1)
        expect(vm.outerEscapes).toBe(0)

        vm.innerOpen = false
        await flushNuxtUpdates()
        pressOnBody('Escape')

        expect(vm.outerEscapes).toBe(1)
    })

    it('does not take focus back from an overlay that opened as it closed', async () => {
        const { wrapper, vm } = await mountTraps()
        const trigger = wrapper.get('[data-testid="trigger"]').element as HTMLElement
        trigger.focus()

        vm.outerOpen = true
        await flushNuxtUpdates()
        expect(document.activeElement).toBe(wrapper.get('[data-testid="outer-first"]').element)

        vm.outerOpen = false
        vm.innerOpen = true
        await flushNuxtUpdates()

        expect(document.activeElement).toBe(wrapper.get('[data-testid="inner-first"]').element)
    })

    it('returns focus to the trigger when the overlay closes', async () => {
        const { wrapper, vm } = await mountTraps()
        const trigger = wrapper.get('[data-testid="trigger"]').element as HTMLElement
        trigger.focus()

        vm.outerOpen = true
        await flushNuxtUpdates()
        vm.outerOpen = false
        await flushNuxtUpdates()

        expect(document.activeElement).toBe(trigger)
    })
})
