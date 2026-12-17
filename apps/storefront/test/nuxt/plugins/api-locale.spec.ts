import { afterEach, describe, expect, it, vi } from 'vitest'

import { useNuxtApp } from '#app'
import apiLocalePlugin from '~/plugins/api-locale'

type OnRequest = (context: { request: unknown, options: { query?: Record<string, unknown> } }) => void

// In the browser the plugin replaces the global $fetch with one that adds the page's language to API requests.
describe('api-locale plugin in the browser', () => {
    const originalFetch = globalThis.$fetch

    afterEach(() => {
        globalThis.$fetch = originalFetch
    })

    function runPlugin(): OnRequest {
        let onRequest: OnRequest | undefined
        globalThis.$fetch = Object.assign(vi.fn(), {
            create: (defaults: { onRequest: OnRequest }) => {
                onRequest = defaults.onRequest
                return originalFetch
            }
        }) as never
        const nuxtApp = useNuxtApp()
        nuxtApp.runWithContext(() => apiLocalePlugin(nuxtApp))
        return onRequest!
    }

    it('adds the page language to every API request, keeping the caller\'s query', () => {
        const onRequest = runPlugin()
        const options = { query: { region_id: 'reg_1' } as Record<string, unknown> }

        onRequest({ request: '/api/cart/cart', options })

        expect(options.query).toEqual({ region_id: 'reg_1', locale: 'en-US' })
    })

    it('leaves requests to other hosts alone', () => {
        const onRequest = runPlugin()
        const options: { query?: Record<string, unknown> } = {}

        onRequest({ request: 'https://api.example.com/store/products', options })

        expect(options.query).toBeUndefined()
    })
})
