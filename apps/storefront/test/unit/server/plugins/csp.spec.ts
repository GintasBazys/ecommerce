import { beforeEach, describe, expect, it, vi } from 'vitest'

type Event = { path: string; context: Record<string, unknown>; headers: Map<string, string> }
type Html = { head: string[] }
type Hook = (context: unknown, extra: { event: Event }) => void

describe('CSP server plugin', () => {
    let hooks: Map<string, Hook>
    let warn: ReturnType<typeof vi.spyOn>

    async function load(reportOnly = true) {
        vi.resetModules()
        hooks = new Map()
        vi.stubGlobal('setResponseHeader', (event: Event, name: string, value: string) => event.headers.set(name.toLowerCase(), value))
        vi.stubGlobal('getResponseHeader', (event: Event, name: string) => event.headers.get(name.toLowerCase()))
        vi.stubGlobal('removeResponseHeader', (event: Event, name: string) => event.headers.delete(name.toLowerCase()))
        vi.stubGlobal('useRuntimeConfig', () => ({
            csp: { reportOnly, reportUri: '' },
            public: {
                MEDUSA_URL: 'https://api.shop.example',
                posthog: { host: 'https://eu.i.posthog.com' },
                sentry: { dsn: '' },
            },
        }))
        vi.stubGlobal('defineNitroPlugin', (plugin: (app: unknown) => void) => plugin)

        const plugin = (await import('../../../../server/plugins/csp')).default as unknown as (app: unknown) => void
        plugin({ hooks: { hook: (name: string, handler: Hook) => hooks.set(name, handler) } })
    }

    // Renders a page the way Nuxt does: render:route, then the app (whose head scripts carry the nonce
    // when the app plugin ran), then render:html.
    function renderPage(options: { headers?: Record<string, string>; stamped?: boolean; noSSR?: boolean } = {}) {
        const event: Event = { path: '/', context: {}, headers: new Map(Object.entries(options.headers ?? {})) }
        hooks.get('render:route')?.({}, { event })
        const nonce = event.context.cspNonce as string
        if (options.noSSR) {
            event.context.nuxt = { noSSR: true }
        }
        const html: Html = {
            head: [options.stamped === false ? '<script type="module" src="/_nuxt/entry.js"></script>' : `<script nonce="${nonce}" type="module" src="/_nuxt/entry.js"></script>`],
        }
        hooks.get('render:html')?.(html, { event })
        return { event, html, nonce }
    }

    beforeEach(async () => {
        warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
        await load()
    })

    it('creates a nonce before rendering and sends it in the header', () => {
        const { event, nonce } = renderPage()

        expect(Buffer.from(nonce, 'base64')).toHaveLength(16)
        expect(event.headers.get('content-security-policy-report-only')).toContain(`'nonce-${nonce}'`)
        expect(event.headers.has('content-security-policy')).toBe(false)
    })

    it('adds the nonce meta tag Vite reads when it preloads chunks', () => {
        const { html, nonce } = renderPage()

        expect(html.head.at(-1)).toBe(`<meta property="csp-nonce" nonce="${nonce}">`)
    })

    it('uses a new nonce for every page', () => {
        expect(renderPage().nonce).not.toBe(renderPage().nonce)
    })

    it('makes pages private, replacing a public Cache-Control', () => {
        expect(renderPage().event.headers.get('cache-control')).toBe('private')
        expect(renderPage({ headers: { 'cache-control': 'public, max-age=60' } }).event.headers.get('cache-control')).toBe('private')
    })

    it('keeps a Cache-Control that is already private or no-store', () => {
        expect(renderPage({ headers: { 'cache-control': 'no-store' } }).event.headers.get('cache-control')).toBe('no-store')
        expect(renderPage({ headers: { 'cache-control': 'private, max-age=0' } }).event.headers.get('cache-control')).toBe('private, max-age=0')
    })

    it('removes CDN-only cache headers from pages', () => {
        const { event } = renderPage({
            headers: { 'cdn-cache-control': 'max-age=600', 'cloudflare-cdn-cache-control': 'max-age=600', 'surrogate-control': 'max-age=600' },
        })

        expect([...event.headers.keys()].filter((name) => name.includes('cdn') || name.includes('surrogate'))).toEqual([])
    })

    it('sends no policy when the rendered head lacks the nonce, and warns once', () => {
        const first = renderPage({ stamped: false })
        renderPage({ stamped: false })

        expect(first.event.headers.size).toBe(0)
        expect(first.html.head).toHaveLength(1)
        expect(warn).toHaveBeenCalledOnce()
    })

    it('does not warn for a page rendered without SSR on request', () => {
        expect(renderPage({ stamped: false, noSSR: true }).event.headers.size).toBe(0)
        expect(warn).not.toHaveBeenCalled()
    })

    it('sends nothing for a render it did not start', () => {
        const event: Event = { path: '/', context: {}, headers: new Map() }
        hooks.get('render:html')?.({ head: [] }, { event })

        expect(event.headers.size).toBe(0)
    })

    it('enforces the policy when NUXT_CSP_REPORT_ONLY is false', async () => {
        await load(false)

        expect(renderPage().event.headers.get('content-security-policy')).toContain("'strict-dynamic'")
    })
})
