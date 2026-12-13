import { describe, expect, it } from 'vitest'

import {
    addCspNonce,
    buildContentSecurityPolicy,
    createCspNonce,
    getCspHeaders,
    postHogOrigins,
    removeInlineImageHandlers,
    sentrySecurityReportUri,
    toOrigin,
} from '../../../../server/utils/csp'

const baseOptions = {
    nonce: 'abc123+/=',
    reportOnly: true,
    reportUri: 'https://o1.ingest.de.sentry.io/api/42/security/?sentry_key=pub',
    connectOrigins: ['https://api.shop.example', 'https://eu.i.posthog.com'],
    medusaOrigin: 'http://localhost:9000',
}

function directives(policy: string): Map<string, string[]> {
    return new Map(
        policy.split(';').map((part) => {
            const [name = '', ...sources] = part.trim().split(/\s+/)
            return [name, sources]
        })
    )
}

describe('content security policy', () => {
    it('creates a fresh base64 nonce of 128 bits each time', () => {
        const first = createCspNonce()

        expect(Buffer.from(first, 'base64')).toHaveLength(16)
        expect(createCspNonce()).not.toBe(first)
    })

    it('is effective against XSS: nonce with strict-dynamic, no plugins, no base element', () => {
        const policy = directives(buildContentSecurityPolicy(baseOptions))

        expect(policy.get('script-src')).toEqual(["'nonce-abc123+/='", "'strict-dynamic'", 'https:', "'unsafe-inline'"])
        expect(policy.get('object-src')).toEqual(["'none'"])
        expect(policy.get('base-uri')).toEqual(["'none'"])
        expect(policy.get('frame-ancestors')).toEqual(["'self'"])
    })

    it('allows the payment, challenge and analytics hosts the storefront uses', () => {
        const policy = directives(buildContentSecurityPolicy(baseOptions))

        expect(policy.get('frame-src')).toEqual(
            expect.arrayContaining(['https://js.stripe.com', 'https://hooks.stripe.com', 'https://challenges.cloudflare.com'])
        )
        expect(policy.get('connect-src')).toEqual(
            expect.arrayContaining(["'self'", 'https://api.shop.example', 'https://eu.i.posthog.com', 'https://api.stripe.com'])
        )
        expect(policy.get('img-src')).toEqual(["'self'", 'data:', 'blob:', 'https:', 'http://localhost:9000'])
        expect(policy.get('font-src')).toEqual(["'self'", 'data:'])
    })

    it('reports to the given endpoint, or not at all without one', () => {
        expect(directives(buildContentSecurityPolicy(baseOptions)).get('report-to')).toEqual(['csp-endpoint'])

        const silent = buildContentSecurityPolicy({ ...baseOptions, reportUri: '' })
        expect(silent).not.toContain('report-uri')
        expect(silent).not.toContain('report-to')
    })

    it('sends everything report-only, Trusted Types included, while report-only', () => {
        const headers = getCspHeaders(baseOptions)

        expect(headers.map((header) => header.name)).toEqual(['Content-Security-Policy-Report-Only', 'Reporting-Endpoints'])
        expect(headers[0]?.value).toContain("'strict-dynamic'")
        expect(headers[0]?.value).toContain("require-trusted-types-for 'script'")
        expect(headers[1]?.value).toBe(`csp-endpoint="${baseOptions.reportUri}"`)
    })

    it('enforces the policy but keeps Trusted Types report-only once enforcing', () => {
        const headers = getCspHeaders({ ...baseOptions, reportOnly: false })
        const enforced = headers.find((header) => header.name === 'Content-Security-Policy')
        const reportOnly = headers.find((header) => header.name === 'Content-Security-Policy-Report-Only')

        expect(enforced?.value).toContain("'nonce-abc123+/='")
        expect(enforced?.value).not.toContain('trusted-types')
        expect(reportOnly?.value).toBe(`require-trusted-types-for 'script'; report-uri ${baseOptions.reportUri}; report-to csp-endpoint`)
    })

    it('adds no Reporting-Endpoints header without a report endpoint', () => {
        expect(getCspHeaders({ ...baseOptions, reportUri: '' }).map((header) => header.name)).toEqual(['Content-Security-Policy-Report-Only'])
    })
})

describe('content security policy sources', () => {
    it('keeps only http(s) origins', () => {
        expect(toOrigin('https://api.shop.example/store/')).toBe('https://api.shop.example')
        expect(toOrigin('javascript:alert(1)')).toBeNull()
        expect(toOrigin('')).toBeNull()
        expect(toOrigin(undefined)).toBeNull()
    })

    it('adds the assets host of PostHog cloud and nothing for a custom proxy', () => {
        expect(postHogOrigins('https://eu.i.posthog.com')).toEqual(['https://eu.i.posthog.com', 'https://eu-assets.i.posthog.com'])
        expect(postHogOrigins('https://ph.shop.example/ingest')).toEqual(['https://ph.shop.example'])
        expect(postHogOrigins('')).toEqual([])
    })

    it("derives Sentry's security endpoint from a DSN", () => {
        expect(sentrySecurityReportUri('https://pub@o1.ingest.de.sentry.io/42')).toBe(
            'https://o1.ingest.de.sentry.io/api/42/security/?sentry_key=pub'
        )
        expect(sentrySecurityReportUri('https://o1.ingest.de.sentry.io/42')).toBe('')
        expect(sentrySecurityReportUri('not a dsn')).toBe('')
        expect(sentrySecurityReportUri('')).toBe('')
    })
})

describe('content security policy markup', () => {
    it('adds the nonce to scripts and preloads that have none', () => {
        const head = [
            '<script type="importmap">{"imports":{}}</script>',
            '<script type="module" src="/_nuxt/entry.js" crossorigin></script>',
            '<script nonce="kept">x()</script>',
            '<link rel="modulepreload" crossorigin href="/_nuxt/page.js">',
            '<link rel="stylesheet" href="/_nuxt/entry.css">',
        ].join('')

        expect(addCspNonce(head, 'n1')).toBe(
            [
                '<script nonce="n1" type="importmap">{"imports":{}}</script>',
                '<script nonce="n1" type="module" src="/_nuxt/entry.js" crossorigin></script>',
                '<script nonce="kept">x()</script>',
                '<link nonce="n1" rel="modulepreload" crossorigin href="/_nuxt/page.js">',
                '<link rel="stylesheet" href="/_nuxt/entry.css">',
            ].join('')
        )
    })

    it("removes @nuxt/image's inline error handler and nothing else", () => {
        const body = `<img src="/a.jpg" data-nuxt-img onerror="this.setAttribute('data-error', 1)" alt="A"><p>onerror</p>`

        expect(removeInlineImageHandlers(body)).toBe('<img src="/a.jpg" data-nuxt-img alt="A"><p>onerror</p>')
        expect(removeInlineImageHandlers('<img onerror="this.setAttribute(&#39;data-error&#39;, 1)" alt="">')).toBe('<img alt="">')
    })
})
