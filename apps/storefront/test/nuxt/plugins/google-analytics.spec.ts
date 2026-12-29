import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, type EffectScope } from 'vue'

import { useNuxtApp } from '#app'
import { useAnalytics } from '~/composables/analytics/useAnalytics'
import { COOKIE_CONSENT_COOKIE_KEY, useCookieConsent } from '~/composables/shared/useCookieConsent'
import googleAnalyticsPlugin from '~/plugins/google-analytics.client'
import { flushNuxtUpdates } from '~~/test/utils/async'

const MEASUREMENT_ID = 'G-TEST'
const OPT_OUT_FLAG = `ga-disable-${MEASUREMENT_ID}`

type GaWindow = Window & Record<string, unknown>

function gaWindow(): GaWindow {
    return window as unknown as GaWindow
}

// What the page handed to gtag, as plain arrays.
function gtagCalls(): unknown[][] {
    return (window.dataLayer ?? []).map((entry) => Array.from(entry as ArrayLike<unknown>))
}

function pageViews(): unknown[][] {
    return gtagCalls().filter(([command, name]) => command === 'event' && name === 'page_view')
}

function gtagScript(): HTMLScriptElement | null {
    return document.head.querySelector<HTMLScriptElement>('script[src^="https://www.googletagmanager.com/gtag/js"]')
}

// The head is written to the DOM on the next frame.
async function renderedGtagScript(): Promise<HTMLScriptElement> {
    return vi.waitFor(() => gtagScript() ?? Promise.reject(new Error('gtag.js was not added')))
}

describe('Google Analytics plugin', () => {
    let scope: EffectScope

    function setMeasurementId(id: string): void {
        useRuntimeConfig().public.googleAnalyticsId = id
    }

    async function runPlugin(): Promise<void> {
        // The consent cookie is written after the current tick; the plugin reads it as a page load would.
        await flushNuxtUpdates()
        const nuxtApp = useNuxtApp()
        scope = effectScope()
        await scope.run(() => nuxtApp.runWithContext(() => googleAnalyticsPlugin(nuxtApp)))
        await flushNuxtUpdates()
    }

    // Answers the banner from another component's cookie ref, as CookieBanner does. A browser's cookieStore
    // announces the change and Nuxt updates the plugin's ref from it; happy-dom's does not, so the test does.
    async function answerBanner(answer: 'accept' | 'decline'): Promise<void> {
        useCookieConsent()[answer]()
        await flushNuxtUpdates()
        const change = Object.assign(new Event('change'), {
            changed: [{ name: COOKIE_CONSENT_COOKIE_KEY, value: answer === 'accept' ? 'accepted' : 'declined' }],
            deleted: []
        })
        ;(globalThis as unknown as { cookieStore: EventTarget }).cookieStore.dispatchEvent(change)
        await flushNuxtUpdates()
    }

    beforeEach(() => setMeasurementId(MEASUREMENT_ID))

    afterEach(async () => {
        scope?.stop()
        useCookie(COOKIE_CONSENT_COOKIE_KEY).value = null
        setMeasurementId('')
        delete window.gtag
        delete window.dataLayer
        Reflect.deleteProperty(window, OPT_OUT_FLAG)
        document.cookie = '_ga=; Max-Age=0; path=/'
        // Stopping the plugin's scope drops its head entry, and unhead removes the tag.
        await vi.waitFor(() => expect(gtagScript()).toBeNull())
    })

    it('loads nothing until the shopper accepts analytics cookies', async () => {
        await runPlugin()

        expect(window.gtag).toBeUndefined()
        expect(gtagScript()).toBeNull()

        await answerBanner('decline')

        expect(window.gtag).toBeUndefined()
        expect(gtagScript()).toBeNull()
    })

    it('loads nothing without a measurement ID, even with consent', async () => {
        setMeasurementId('')
        useCookieConsent().accept()
        await runPlugin()

        expect(window.gtag).toBeUndefined()
        expect(gtagScript()).toBeNull()
    })

    it('starts for a shopper who accepted earlier, leaving page views to GA', async () => {
        useCookieConsent().accept()
        await runPlugin()

        expect((await renderedGtagScript()).async).toBe(true)
        // GA counts the page itself when it starts; one sent here as well would count it twice.
        expect(pageViews()).toEqual([])
    })

    it('sends a page view with the new title after each navigation, but not for the page GA counted or a hash link', async () => {
        useCookieConsent().accept()
        await runPlugin()
        const finishPage = async (path: string) => {
            await useRouter().push(path)
            await useNuxtApp().callHook('page:finish')
            await new Promise((resolve) => setTimeout(resolve, 0))
        }

        await finishPage(useRouter().currentRoute.value.fullPath)
        expect(pageViews()).toEqual([])

        document.title = 'All Products'
        await finishPage('/category/all-products')
        await finishPage('/category/all-products#reviews')

        expect(pageViews()).toEqual([
            ['event', 'page_view', { page_location: `${window.location.origin}/category/all-products`, page_title: 'All Products', site_language: 'en' }]
        ])
    })

    it('reports every page without the secrets in its address, to page views and to other events', async () => {
        useCookieConsent().accept()
        await runPlugin()

        await useRouter().push('/reset-password?token=secret&email=a@example.com')
        // Every event carries the page last set, so it must already be the new one when that page is set up.
        expect(gtagCalls().at(-1)).toEqual(['set', expect.objectContaining({ page_location: `${window.location.origin}/reset-password` })])

        await useNuxtApp().callHook('page:finish')
        await new Promise((resolve) => setTimeout(resolve, 0))
        expect(pageViews().at(-1)?.[2]).toMatchObject({ page_location: `${window.location.origin}/reset-password` })
        expect(JSON.stringify(gtagCalls())).not.toContain('secret')
    })

    it('deletes cookies left from an earlier consent that ran out or was withdrawn', async () => {
        document.cookie = '_ga=GA1.1.123; path=/'
        await runPlugin()

        expect(document.cookie).not.toContain('_ga=')
        expect(window.gtag).toBeUndefined()
    })

    it('does not start on an address with a payment secret, but does before the next page is set up', async () => {
        await useRouter().push('/payment-return?cart=cart_1&payment_intent_client_secret=pi_1_secret_1')
        useCookieConsent().accept()
        await runPlugin()

        expect(window.gtag).toBeUndefined()
        expect(gtagScript()).toBeNull()

        await useRouter().push('/order-completed?orderId=order_1')

        expect(window.gtag).toBeDefined()
        expect(await renderedGtagScript()).toBeTruthy()
        await useNuxtApp().callHook('page:finish')
        expect(pageViews()).toEqual([])
    })

    it('starts on Accept, and declining later opts out first, then denies consent and deletes its cookies', async () => {
        await runPlugin()
        await answerBanner('accept')

        expect(await renderedGtagScript()).toBeTruthy()

        // Each gtag call with the opt-out flag as it stood then: it must already be set when consent is denied,
        // so the update itself sends nothing.
        const callsWithOptOut: [unknown[], unknown][] = []
        const gtag = window.gtag!
        window.gtag = (...args: unknown[]) => {
            callsWithOptOut.push([args, gaWindow()[OPT_OUT_FLAG]])
            gtag(...args)
        }
        document.cookie = '_ga=GA1.1.123; path=/'
        await answerBanner('decline')

        expect(callsWithOptOut).toContainEqual([['consent', 'update', { analytics_storage: 'denied' }], true])
        expect(document.cookie).not.toContain('_ga=')

        await answerBanner('accept')

        expect(gaWindow()[OPT_OUT_FLAG]).toBe(false)
        expect(gtagCalls()).toContainEqual(['consent', 'update', { analytics_storage: 'granted' }])
        // GA started earlier on this page load and counts nothing itself, so the page is counted here.
        expect(gtagCalls().at(-1)).toEqual(['event', 'page_view', expect.objectContaining({ page_title: document.title })])
    })
})

describe('useAnalytics', () => {
    let sent: unknown[][]

    function track(): boolean {
        return useAnalytics().track('login', { method: 'email' })
    }

    beforeEach(() => {
        sent = []
        window.gtag = (...args: unknown[]) => sent.push(args)
        useRuntimeConfig().public.googleAnalyticsId = MEASUREMENT_ID
    })

    afterEach(() => {
        delete window.gtag
        useRuntimeConfig().public.googleAnalyticsId = ''
        useCookie(COOKIE_CONSENT_COOKIE_KEY).value = null
    })

    it('sends nothing before the shopper answers or after declining', async () => {
        expect(track()).toBe(false)

        useCookieConsent().decline()
        await flushNuxtUpdates()

        expect(track()).toBe(false)
        expect(sent).toEqual([])
    })

    it('sends nothing without a measurement ID', async () => {
        useRuntimeConfig().public.googleAnalyticsId = ''
        useCookieConsent().accept()
        await flushNuxtUpdates()

        expect(track()).toBe(false)
        expect(sent).toEqual([])
    })

    it('sends the event with the page language once the shopper accepted', async () => {
        useCookieConsent().accept()
        await flushNuxtUpdates()

        expect(track()).toBe(true)
        expect(sent).toEqual([['event', 'login', { method: 'email', site_language: 'en' }]])
    })
})
