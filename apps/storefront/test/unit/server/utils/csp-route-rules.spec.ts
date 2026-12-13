import { describe, expect, it } from 'vitest'

import { assertRouteRulesSupportCsp } from '../../../../server/utils/csp-route-rules'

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
        ['/products/**', { headers: { 'Cache-Control': 'public, max-age=60' } }, 'a public Cache-Control header'],
        ['/sale', { headers: { 'cache-control': 'max-age=0, s-maxage=600' } }, 'a public Cache-Control header'],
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
})
