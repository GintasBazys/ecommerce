import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createCspHeaders, createCspNonce, isPrivateCacheControl, type CspConfig } from '../../../../server/utils/csp'

const SENTRY_REPORT_URI = 'https://o1.ingest.de.sentry.io/api/42/security/?sentry_key=pub'

const baseConfig: CspConfig = {
    reportOnly: true,
    reportUri: '',
    trustedTypes: false,
    medusaUrl: 'http://localhost:9000/',
    googleAnalytics: true,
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
            'https://o1.ingest.de.sentry.io',
            'https://*.stripe.com',
            'https://*.google-analytics.com',
            'https://*.analytics.google.com',
            'https://www.googletagmanager.com',
        ])
        expect(policy.get('img-src')).toEqual(["'self'", 'data:', 'blob:', 'https:', 'http://localhost:9000'])
    })

    it('leaves Google Analytics out without a measurement ID and skips missing or non-http origins', () => {
        const policy = policyOf({ googleAnalytics: false, medusaUrl: 'javascript:alert(1)', sentryDsn: '' })

        expect(policy.get('connect-src')).toEqual(["'self'", 'https://*.stripe.com'])
    })

    it('sends everything report-only by default, without Trusted Types', () => {
        const headers = headersFor()

        expect(Object.keys(headers)).toEqual(['Content-Security-Policy-Report-Only', 'Reporting-Endpoints'])
        expect(headers['Content-Security-Policy-Report-Only']).not.toContain('trusted-types')
        expect(headers['Reporting-Endpoints']).toBe(`csp-endpoint="${SENTRY_REPORT_URI}"`)
        expect(Object.keys(headersFor({ reportOnly: false }))).toEqual(['Content-Security-Policy', 'Reporting-Endpoints'])
    })

    it('adds the Trusted Types audit, report-only, when NUXT_CSP_TRUSTED_TYPES is true', () => {
        expect(headersFor({ trustedTypes: true })['Content-Security-Policy-Report-Only']).toContain("require-trusted-types-for 'script'")
    })

    it('stays report-only unless NUXT_CSP_REPORT_ONLY is false', () => {
        expect(headersFor({ reportOnly: true })['Content-Security-Policy']).toBeUndefined()
        expect(policyOf().get('script-src')).not.toContain("'unsafe-hashes'")
    })

    it('enforces the policy on false but keeps Trusted Types report-only', () => {
        const headers = headersFor({ reportOnly: false, trustedTypes: true })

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

    it('keeps the path before the project id of a DSN, as the Sentry SDK does', () => {
        expect(policyOf({ sentryDsn: 'https://pub@sentry.shop.example/sentry/42' }).get('report-uri')).toEqual([
            'https://sentry.shop.example/sentry/api/42/security/?sentry_key=pub',
        ])
    })

    it('sends Trusted Types only where its reports go, also once enforcing', () => {
        expect(headersFor({ sentryDsn: '', trustedTypes: true })['Content-Security-Policy-Report-Only']).not.toContain('trusted-types')
        expect(Object.keys(headersFor({ sentryDsn: '', reportOnly: false, trustedTypes: true }))).toEqual(['Content-Security-Policy'])
    })

    it('sends no reports without a usable endpoint or DSN', () => {
        const headers = headersFor({ sentryDsn: 'https://o1.ingest.de.sentry.io/42' })

        expect(Object.keys(headers)).toEqual(['Content-Security-Policy-Report-Only'])
        expect(headers['Content-Security-Policy-Report-Only']).not.toContain('report-')
    })
})

describe('isPrivateCacheControl', () => {
    it.each([
        ['private', true],
        ['no-store', true],
        ['private, max-age=0', true],
        ['No-Store, no-cache', true],
        ['public, max-age=60', false],
        ['max-age=0, s-maxage=600', false],
        ['no-cache', false],
        ['', false],
        [undefined, false],
    ])('%j is private: %j', (value, expected) => {
        expect(isPrivateCacheControl(value)).toBe(expected)
    })
})
