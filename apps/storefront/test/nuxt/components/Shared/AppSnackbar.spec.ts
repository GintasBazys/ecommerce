import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { clearNuxtState } from '#app'
import AppSnackbar from '~/components/Shared/AppSnackbar.vue'
import { useSnackbar } from '~/composables/shared/useSnackbar'
import { flushNuxtUpdates } from "~~/test/utils/async"
import { cleanupDocumentBody, cleanupMountedWrappers, getBodyElement, trackWrapper } from "~~/test/utils/dom"

async function mountSnackbar(): Promise<void> {
    const wrapper = await mountSuspended(AppSnackbar, {
        route: '/'
    })

    trackWrapper(wrapper)
}

async function showMountedSnackbar(message: string, tone: 'success' | 'error' | 'info' = 'info'): Promise<void> {
    const { showSnackbar } = useSnackbar()

    showSnackbar(message, tone, 30000)
    await flushNuxtUpdates()
}

function getSnackbarElement(): HTMLElement {
    return getBodyElement('[role="status"], [role="alert"]', 'Snackbar')
}

function getTimerElement(): HTMLElement {
    return getBodyElement('[data-snackbar-timer]', 'Snackbar timer')
}

function getDismissButton(): HTMLButtonElement {
    const button = [...document.body.querySelectorAll<HTMLButtonElement>('button')].find((element) =>
        element.textContent?.includes('Dismiss notification')
    )

    if (!button) {
        throw new Error('Dismiss button was not found')
    }

    return button
}

describe('AppSnackbar', () => {
    beforeEach(() => {
        clearNuxtState('app-snackbar')
    })

    afterEach(() => {
        const { closeSnackbar } = useSnackbar()

        closeSnackbar()
        cleanupMountedWrappers()
        cleanupDocumentBody()
    })

    it('renders a prominent success notification', async () => {
        await mountSnackbar()
        await showMountedSnackbar('Your account is ready.', 'success')

        const snackbar = getSnackbarElement()

        expect(snackbar.getAttribute('role')).toBe('status')
        expect(snackbar.getAttribute('aria-live')).toBe('polite')
        expect(snackbar.textContent).toContain('Success')
        expect(snackbar.textContent).toContain('Your account is ready.')
        expect(getTimerElement().className).toContain('border-success-400')
    })

    it('renders errors as assertive action-needed notifications', async () => {
        await mountSnackbar()
        await showMountedSnackbar('Email or password is incorrect. Please check your details and try again.', 'error')

        const snackbar = getSnackbarElement()

        expect(snackbar.getAttribute('role')).toBe('alert')
        expect(snackbar.getAttribute('aria-live')).toBe('assertive')
        expect(snackbar.textContent).toContain('Action needed')
        expect(snackbar.textContent).toContain('Email or password is incorrect')
        expect(getTimerElement().className).toContain('border-danger-400')
    })

    it('drains its side bar over the time it stays open', async () => {
        await mountSnackbar()
        await showMountedSnackbar('Sign in to save products to your wishlist.')

        const timer = getTimerElement()

        // The bar stays in place while the window around it slides away, so the two move together.
        expect(timer.className).toContain('animate-drain-counter')
        expect(timer.className).toContain('border-accent-300')
        expect(timer.style.animationDuration).toBe('30000ms')
        expect(timer.parentElement?.className).toMatch(/\banimate-drain\b/)
        expect(timer.parentElement?.style.animationDuration).toBe('30000ms')
    })

    it('restarts the side bar when a new message replaces the current one', async () => {
        await mountSnackbar()
        await showMountedSnackbar('Added to wishlist', 'success')

        const firstTimer = getTimerElement()

        await showMountedSnackbar('Removed from wishlist', 'success')

        expect(getTimerElement()).not.toBe(firstTimer)
        expect(getSnackbarElement().textContent).toContain('Removed from wishlist')
    })

    it('can be dismissed by the user', async () => {
        await mountSnackbar()
        await showMountedSnackbar('Cart was updated.', 'success')

        getDismissButton().click()
        await flushNuxtUpdates()

        expect(document.body.textContent).not.toContain('Cart was updated.')
    })
})
