import { afterEach, describe, expect, it, vi } from 'vitest'

import { useNuxtApp } from '#app'
import apiLocalePlugin from '~/plugins/api-locale'
import { withPageLanguage } from '~/utils/pageLanguage'

const ORIGIN = 'https://shop.example.com'

describe('withPageLanguage', () => {
    it('adds the language to this storefront\'s API URLs, keeping their query', () => {
        expect(withPageLanguage('/api/cart/cart?region_id=reg_1', 'lt-LT', ORIGIN)).toBe('/api/cart/cart?region_id=reg_1&locale=lt-LT')
        expect(withPageLanguage(`${ORIGIN}/api/regions`, 'lt-LT', ORIGIN)).toBe(`${ORIGIN}/api/regions?locale=lt-LT`)
    })

    it('leaves pages, assets and other hosts alone', () => {
        expect(withPageLanguage('/lt/preke/x', 'lt-LT', ORIGIN)).toBe('/lt/preke/x')
        expect(withPageLanguage('https://api.example.com/api/products', 'lt-LT', ORIGIN)).toBe('https://api.example.com/api/products')
    })
})

// In the browser the plugin wraps fetch, which $fetch, useFetch and plain fetch calls all go through.
describe('api-locale plugin in the browser', () => {
    const originalFetch = globalThis.fetch

    afterEach(() => {
        globalThis.fetch = originalFetch
    })

    it('sends every API request with the page language', async () => {
        const nativeFetch = vi.fn().mockResolvedValue(new Response('{}'))
        globalThis.fetch = nativeFetch
        const nuxtApp = useNuxtApp()
        nuxtApp.runWithContext(() => apiLocalePlugin(nuxtApp))

        await $fetch('/api/cart/cart', { query: { region_id: 'reg_1' } })

        expect(String(nativeFetch.mock.calls[0]?.[0])).toMatch(/\/api\/cart\/cart\?region_id=reg_1&locale=en-US$/)
    })
})
