import { describe, expect, it } from 'vitest'

import { assertRouteRulesSupportCsp } from '../../../modules/csp'

describe('assertRouteRulesSupportCsp', () => {
    it('accepts the route rules the storefront builds with', () => {
        expect(() =>
            assertRouteRulesSupportCsp({
                '/__nuxt_error': { cache: false },
                '/lt/**': { redirect: { to: '/', statusCode: 301 } },
                '/_nuxt/**': { headers: { 'cache-control': 'public, max-age=31536000, immutable' } },
                '/account/**': { headers: { 'Cache-Control': 'private, no-store' } },
            })
        ).not.toThrow()
    })

    it.each([
        ['/', { swr: 600 }, 'swr'],
        ['/blog/**', { isr: true }, 'isr'],
        ['/about', { prerender: true }, 'prerender'],
        ['/category/**', { cache: { maxAge: 60 } }, 'cache'],
        ['/checkout', { ssr: false }, 'ssr: false'],
        ['/products/**', { headers: { 'Cache-Control': 'public, max-age=60' } }, 'Cache-Control "public, max-age=60"'],
        ['/sale', { headers: { 'cache-control': 'no-cache' } }, 'Cache-Control "no-cache"'],
        ['/deals', { headers: { 'CDN-Cache-Control': 'max-age=600' } }, 'a CDN-Cache-Control header'],
        ['/news', { headers: { 'cloudflare-cdn-cache-control': 'max-age=600' } }, 'a cloudflare-cdn-cache-control header'],
        ['/help', { headers: { 'Surrogate-Control': 'max-age=600' } }, 'a Surrogate-Control header'],
    ])('refuses the page rule %s', (path, rules, problem) => {
        expect(() => assertRouteRulesSupportCsp({ [path]: rules })).toThrow(`Route rule "${path}" sets ${problem}`)
    })

    it('leaves assets, API routes and files alone', () => {
        expect(() =>
            assertRouteRulesSupportCsp({
                '/api/categories/navigation': { swr: 60 },
                '/_ipx/**': { cache: { maxAge: 60 } },
                '/sitemap.xml': { prerender: true },
                '/lt/_payload.json': { ssr: false },
            })
        ).not.toThrow()
    })

    it('leaves public asset folders alone, but not the site root', () => {
        const fontsRule = { cache: { maxAge: 31536000 }, headers: { 'cache-control': 'public, max-age=31536000, immutable' } }

        // @nuxt/fonts serves its downloaded fonts as a public asset folder at /_fonts.
        expect(() => assertRouteRulesSupportCsp({ '/_fonts/**': fontsRule }, ['/', '/_fonts'])).not.toThrow()
        expect(() => assertRouteRulesSupportCsp({ '/_fontsale': fontsRule }, ['/_fonts'])).toThrow('Route rule "/_fontsale"')
        expect(() => assertRouteRulesSupportCsp({ '/**': fontsRule }, ['/'])).toThrow('Route rule "/**"')
    })
})
