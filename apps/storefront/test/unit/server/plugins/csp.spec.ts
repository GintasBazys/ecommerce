import { beforeEach, describe, expect, it, vi } from 'vitest'

type RenderHtml = {
    htmlAttrs: string[]
    head: string[]
    bodyAttrs: string[]
    bodyPrepend: string[]
    body: string[]
    bodyAppend: string[]
}
type RenderHook = (html: RenderHtml, context: { event: unknown }) => void

describe('CSP server plugin', () => {
    let renderHtml: RenderHook
    let renderIsland: (island: { html: string }) => void
    let setResponseHeader: ReturnType<typeof vi.fn>

    async function load(csp: { reportOnly: boolean; reportUri: string }) {
        vi.resetModules()
        setResponseHeader = vi.fn()
        vi.stubGlobal('setResponseHeader', setResponseHeader)
        vi.stubGlobal('useRuntimeConfig', () => ({
            csp,
            public: {
                MEDUSA_URL: 'https://api.shop.example',
                posthog: { host: 'https://eu.i.posthog.com' },
                sentry: { dsn: 'https://pub@o1.ingest.de.sentry.io/42' },
            },
        }))
        vi.stubGlobal('defineNitroPlugin', (plugin: (app: unknown) => void) => plugin)

        const plugin = (await import('../../../../server/plugins/csp')).default as unknown as (app: unknown) => void
        plugin({
            hooks: {
                hook: (name: string, handler: RenderHook) => {
                    if (name === 'render:html') {
                        renderHtml = handler
                    }
                    if (name === 'render:island') {
                        renderIsland = handler as unknown as (island: { html: string }) => void
                    }
                },
            },
        })
    }

    function page(): RenderHtml {
        return {
            htmlAttrs: [],
            head: ['<script type="importmap">{}</script><link rel="modulepreload" href="/_nuxt/a.js">'],
            bodyAttrs: [],
            bodyPrepend: ['<div id="teleports"><script>teleported()</script></div>'],
            body: [`<div id="__nuxt"><img onerror="this.setAttribute('data-error', 1)" src="/x.jpg"><script>alert(1)</script></div>`],
            bodyAppend: ['<script type="application/json" id="__NUXT_DATA__">[]</script><script>window.__NUXT__={}</script>'],
        }
    }

    function header(name: string): string | undefined {
        return setResponseHeader.mock.calls.find((call) => call[1] === name)?.[2] as string | undefined
    }

    beforeEach(async () => {
        await load({ reportOnly: true, reportUri: '' })
    })

    it('nonces the head and closing scripts with the nonce of the header', () => {
        const html = page()
        renderHtml(html, { event: {} })

        const policy = header('Content-Security-Policy-Report-Only') ?? ''
        const nonce = /'nonce-([^']+)'/.exec(policy)?.[1]

        expect(nonce).toBeTruthy()
        expect(html.head[0]).toBe(`<meta property="csp-nonce" nonce="${nonce}">`)
        expect(html.head[1]).toContain(`<script nonce="${nonce}" type="importmap">`)
        expect(html.head[1]).toContain(`<link nonce="${nonce}" rel="modulepreload"`)
        expect(html.bodyAppend[0]?.match(new RegExp(`nonce="${nonce?.replace(/[+/]/g, '\\$&')}"`, 'g'))).toHaveLength(2)
    })

    it('never nonces page content and drops the inline image handler', () => {
        const html = page()
        renderHtml(html, { event: {} })

        expect(html.body[0]).toBe('<div id="__nuxt"><img src="/x.jpg"><script>alert(1)</script></div>')
        expect(html.bodyPrepend[0]).toBe('<div id="teleports"><script>teleported()</script></div>')
    })

    it('drops the inline image handler from server components too', () => {
        const island = { html: `<img onerror="this.setAttribute('data-error', 1)" src="/x.jpg">` }
        renderIsland(island)

        expect(island.html).toBe('<img src="/x.jpg">')
    })

    it('uses a new nonce for every page', () => {
        renderHtml(page(), { event: {} })
        renderHtml(page(), { event: {} })

        const nonces = setResponseHeader.mock.calls
            .filter((call) => call[1] === 'Content-Security-Policy-Report-Only')
            .map((call) => /'nonce-([^']+)'/.exec(call[2] as string)?.[1])

        expect(nonces).toHaveLength(2)
        expect(nonces[0]).not.toBe(nonces[1])
    })

    it('allows the configured hosts and reports to Sentry by default', () => {
        renderHtml(page(), { event: {} })
        const policy = header('Content-Security-Policy-Report-Only') ?? ''

        expect(policy).toContain('https://api.shop.example')
        expect(policy).toContain('https://eu-assets.i.posthog.com')
        expect(policy).toContain('https://o1.ingest.de.sentry.io')
        expect(policy).toContain('report-uri https://o1.ingest.de.sentry.io/api/42/security/?sentry_key=pub')
        expect(header('Content-Security-Policy')).toBeUndefined()
    })

    it('enforces the policy and uses the configured report endpoint when asked', async () => {
        await load({ reportOnly: false, reportUri: 'https://reports.example/csp' })
        renderHtml(page(), { event: {} })

        expect(header('Content-Security-Policy')).toContain('report-uri https://reports.example/csp')
        expect(header('Content-Security-Policy-Report-Only')).toContain("require-trusted-types-for 'script'")
        expect(header('Reporting-Endpoints')).toBe('csp-endpoint="https://reports.example/csp"')
    })
})
