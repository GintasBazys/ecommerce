import { createHash } from 'node:crypto'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { assertPagesAreNotCached, createCspHeaders, createCspNonce, type CspConfig } from '../../../../server/utils/csp'

const SENTRY_REPORT_URI = 'https://o1.ingest.de.sentry.io/api/42/security/?sentry_key=pub'

const baseConfig: CspConfig = {
    reportOnly: true,
    reportUri: '',
    medusaUrl: 'http://localhost:9000/',
    posthogHost: 'https://eu.i.posthog.com',
    sentryDsn: 'https://pub@o1.ingest.de.sentry.io/42',
}

function headersFor(config: Partial<CspConfig> = {}, nonce = 'abc123+/=') {
    return createCspHeaders({ ...baseConfig, ...config })(nonce)
}

function directives(policy: string | undefined): Map<string, string[]> {
    return new Map(
        (policy ?? '').split(';').map((part) => {
            const [name = '', ...sources] = part.trim().split(/\s+/)
            return [name, sources]
        })
    )
}

function policyOf(config: Partial<CspConfig> = {}) {
    const headers = headersFor(config)
    return directives(headers['Content-Security-Policy'] ?? headers['Content-Security-Policy-Report-Only'])
}

describe('CSP nonce', () => {
    it('is 128 random bits, new each time', () => {
        const first = createCspNonce()

        expect(Buffer.from(first, 'base64')).toHaveLength(16)
        expect(createCspNonce()).not.toBe(first)
    })
})

describe('CSP headers', () => {
    let warn: ReturnType<typeof vi.spyOn>

    beforeEach(() => {
        warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    })

    afterEach(() => {
        warn.mockRestore()
    })

    it('is effective against XSS: nonce with strict-dynamic, no plugins, no base element', () => {
        const policy = policyOf()

        expect(policy.get('script-src')?.slice(0, 2)).toEqual(["'nonce-abc123+/='", "'strict-dynamic'"])
        expect(policy.get('object-src')).toEqual(["'none'"])
        expect(policy.get('base-uri')).toEqual(["'none'"])
        expect(policy.get('frame-ancestors')).toEqual(["'self'"])
    })

    it("allows @nuxt/image's inline error handler by its hash", () => {
        const handler = "this.setAttribute('data-error', 1)"
        const hash = `'sha256-${createHash('sha256').update(handler).digest('base64')}'`

        expect(policyOf().get('script-src')).toEqual(expect.arrayContaining(["'unsafe-hashes'", hash]))
    })

    it('uses the nonce it is given', () => {
        const cspHeaders = createCspHeaders(baseConfig)

        expect(cspHeaders('first')['Content-Security-Policy-Report-Only']).toContain("'nonce-first'")
        expect(cspHeaders('second')['Content-Security-Policy-Report-Only']).toContain("'nonce-second'")
    })

    it('allows the payment, challenge, analytics and backend hosts', () => {
        const policy = policyOf()

        expect(policy.get('frame-src')).toEqual([
            'https://js.stripe.com',
            'https://*.js.stripe.com',
            'https://hooks.stripe.com',
            'https://challenges.cloudflare.com',
        ])
        expect(policy.get('connect-src')).toEqual([
            "'self'",
            'http://localhost:9000',
            'https://eu.i.posthog.com',
            'https://eu-assets.i.posthog.com',
            'https://o1.ingest.de.sentry.io',
            'https://*.stripe.com',
        ])
        expect(policy.get('img-src')).toEqual(["'self'", 'data:', 'blob:', 'https:', 'http://localhost:9000'])
    })

    it('adds only the host of a PostHog reverse proxy and skips missing or non-http origins', () => {
        const policy = policyOf({ posthogHost: 'https://ph.shop.example/ingest', medusaUrl: 'javascript:alert(1)', sentryDsn: '' })

        expect(policy.get('connect-src')).toEqual(["'self'", 'https://ph.shop.example', 'https://*.stripe.com'])
    })

    it('sends everything report-only, Trusted Types included, by default', () => {
        const headers = headersFor()

        expect(Object.keys(headers)).toEqual(['Content-Security-Policy-Report-Only', 'Reporting-Endpoints'])
        expect(headers['Content-Security-Policy-Report-Only']).toContain("require-trusted-types-for 'script'")
        expect(headers['Reporting-Endpoints']).toBe(`csp-endpoint="${SENTRY_REPORT_URI}"`)
    })

    it.each([true, '', 0, 'false', undefined])('stays report-only when NUXT_CSP_REPORT_ONLY is %j', (reportOnly) => {
        expect(headersFor({ reportOnly })['Content-Security-Policy']).toBeUndefined()
    })

    it('enforces the policy on false but keeps Trusted Types report-only', () => {
        const headers = headersFor({ reportOnly: false })

        expect(headers['Content-Security-Policy']).toContain("'nonce-abc123+/='")
        expect(headers['Content-Security-Policy']).not.toContain('trusted-types')
        expect(headers['Content-Security-Policy-Report-Only']).toBe(
            `require-trusted-types-for 'script'; report-uri ${SENTRY_REPORT_URI}; report-to csp-endpoint`
        )
    })

    it('reports to an https endpoint when one is configured', () => {
        const policy = policyOf({ reportUri: 'https://reports.example/csp' })

        expect(policy.get('report-uri')).toEqual(['https://reports.example/csp'])
        expect(policy.get('report-to')).toEqual(['csp-endpoint'])
        expect(warn).not.toHaveBeenCalled()
    })

    it('accepts http only for this machine', () => {
        expect(policyOf({ reportUri: 'http://localhost:8080/csp' }).get('report-uri')).toEqual(['http://localhost:8080/csp'])
        expect(warn).not.toHaveBeenCalled()
    })

    it.each(['http://reports.example/csp', 'not a url', 'javascript:alert(1)'])('falls back to Sentry with a warning for %j', (reportUri) => {
        expect(policyOf({ reportUri }).get('report-uri')).toEqual([SENTRY_REPORT_URI])
        expect(warn).toHaveBeenCalledOnce()
    })

    it('sends no reports without a usable endpoint or DSN', () => {
        const headers = headersFor({ sentryDsn: 'https://o1.ingest.de.sentry.io/42' })

        expect(Object.keys(headers)).toEqual(['Content-Security-Policy-Report-Only'])
        expect(headers['Content-Security-Policy-Report-Only']).not.toContain('report-')
    })
})

describe('page caching guard', () => {
    it('accepts the route rules the storefront has', () => {
        expect(() =>
            assertPagesAreNotCached({
                '/__nuxt_error': { cache: false },
                '/lt/**': { redirect: { to: '/', statusCode: 301 } },
                '/_nuxt/**': { headers: { 'cache-control': 'public, max-age=31536000, immutable' } },
            })
        ).not.toThrow()
    })

    it.each([
        ['/', { swr: 600 }],
        ['/blog/**', { isr: true }],
        ['/about', { prerender: true }],
        ['/category/**', { cache: { maxAge: 60 } }],
    ])('refuses to cache the page %s', (path, rules) => {
        expect(() => assertPagesAreNotCached({ [path]: rules })).toThrow(`Route rule "${path}"`)
    })

    it('leaves assets, API routes and files alone', () => {
        expect(() =>
            assertPagesAreNotCached({
                '/api/categories/navigation': { swr: 60 },
                '/_ipx/**': { cache: { maxAge: 60 } },
                '/sitemap.xml': { prerender: true },
            })
        ).not.toThrow()
    })
})
