import { beforeEach, describe, expect, it, vi } from 'vitest'

type Event = { context: Record<string, unknown>; headers: Map<string, string> }
type Hook = (context: unknown, extra: { event: Event }) => void

describe('CSP server plugin', () => {
    let hooks: Map<string, Hook>

    async function load(options: { reportOnly?: unknown; routeRules?: Record<string, Record<string, unknown>> } = {}) {
        vi.resetModules()
        hooks = new Map()
        vi.stubGlobal('setResponseHeader', (event: Event, name: string, value: string) => event.headers.set(name.toLowerCase(), value))
        vi.stubGlobal('getResponseHeader', (event: Event, name: string) => event.headers.get(name.toLowerCase()))
        vi.stubGlobal('useRuntimeConfig', () => ({
            nitro: { routeRules: options.routeRules ?? {} },
            csp: { reportOnly: options.reportOnly ?? true, reportUri: '' },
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

    function renderPage(headers: Record<string, string> = {}): Event {
        const event: Event = { context: {}, headers: new Map(Object.entries(headers)) }
        hooks.get('render:route')?.({}, { event })
        hooks.get('render:html')?.({ head: [] }, { event })
        return event
    }

    beforeEach(async () => {
        await load()
    })

    it('creates a nonce before rendering and sends it in the header', () => {
        const event = renderPage()
        const nonce = event.context.cspNonce as string

        expect(Buffer.from(nonce, 'base64')).toHaveLength(16)
        expect(event.headers.get('content-security-policy-report-only')).toContain(`'nonce-${nonce}'`)
        expect(event.headers.has('content-security-policy')).toBe(false)
    })

    it('adds the nonce meta tag Vite reads when it preloads chunks', () => {
        const event: Event = { context: {}, headers: new Map() }
        const html = { head: ['<title>Shop</title>'] }
        hooks.get('render:route')?.({}, { event })
        hooks.get('render:html')?.(html, { event })

        expect(html.head).toEqual(['<title>Shop</title>', `<meta property="csp-nonce" nonce="${event.context.cspNonce as string}">`])
    })

    it('uses a new nonce for every page', () => {
        expect(renderPage().context.cspNonce).not.toBe(renderPage().context.cspNonce)
    })

    it('keeps shared caches from storing the page, unless the page set its own Cache-Control', () => {
        expect(renderPage().headers.get('cache-control')).toBe('private')
        expect(renderPage({ 'cache-control': 'no-store' }).headers.get('cache-control')).toBe('no-store')
    })

    it('sends nothing for a render it did not start', () => {
        const event: Event = { context: {}, headers: new Map() }
        const html = { head: [] as string[] }
        hooks.get('render:html')?.(html, { event })

        expect(event.headers.size).toBe(0)
        expect(html.head).toEqual([])
    })

    it('enforces the policy when NUXT_CSP_REPORT_ONLY is false', async () => {
        await load({ reportOnly: false })

        expect(renderPage().headers.get('content-security-policy')).toContain("'strict-dynamic'")
    })

    it('refuses to start when a route rule would cache pages', async () => {
        await expect(load({ routeRules: { '/': { swr: 60 } } })).rejects.toThrow('Route rule "/" sets swr')
    })
})
