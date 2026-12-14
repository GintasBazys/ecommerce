import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it } from 'vitest'

import CookieBanner from '~/components/Shared/CookieBanner.vue'
import { COOKIE_CONSENT_COOKIE_KEY, useCookieConsent } from '~/composables/shared/useCookieConsent'
import { flushNuxtUpdates } from "~~/test/utils/async"
import { cleanupDocumentBody, cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

function getBanner(): HTMLElement | null {
    return document.body.querySelector<HTMLElement>('[aria-label="Cookie preferences"]')
}

function getButton(label: string): HTMLButtonElement {
    const button = [...document.body.querySelectorAll<HTMLButtonElement>('button')].find((candidate) => candidate.textContent?.trim() === label)

    if (!button) {
        throw new Error(`${label} button was not found`)
    }

    return button
}

// The banner renders only this long after mounting.
const BANNER_DELAY_MS = 800

async function mountBanner(): Promise<void> {
    // The page's main landmark, as AppShell renders it.
    const main = document.body.appendChild(document.createElement('main'))
    main.id = 'main-content'
    main.tabIndex = -1

    trackWrapper(await mountSuspended(CookieBanner, { attachTo: document.body.appendChild(document.createElement('div')) }))
    await new Promise((resolve) => setTimeout(resolve, BANNER_DELAY_MS + 50))
    await flushNuxtUpdates()
}

describe('CookieBanner', () => {
    afterEach(() => {
        cleanupMountedWrappers()
        cleanupDocumentBody()
        useCookie(COOKIE_CONSENT_COOKIE_KEY).value = null
    })

    it('does not take focus on first visit, and continues in the main content after a choice', async () => {
        await mountBanner()

        expect(getBanner()).not.toBeNull()
        expect(getBanner()?.contains(document.activeElement)).toBe(false)

        const accept = getButton('Accept')
        accept.focus()
        accept.click()
        await flushNuxtUpdates()

        expect(getBanner()).toBeNull()
        expect(document.activeElement?.id).toBe('main-content')
    })

    it('moves focus into a reopened banner and back to the control that opened it', async () => {
        useCookie(COOKIE_CONSENT_COOKIE_KEY).value = 'declined'
        const settings = document.body.appendChild(document.createElement('button'))
        settings.textContent = 'Cookie Settings'

        await mountBanner()
        expect(getBanner()).toBeNull()

        settings.focus()
        useCookieConsent().openBanner()
        await flushNuxtUpdates()

        expect(document.activeElement).toBe(getBanner())

        getButton('Decline').click()
        await flushNuxtUpdates()

        expect(getBanner()).toBeNull()
        expect(document.activeElement).toBe(settings)
    })
})
