import { beforeEach, describe, expect, it, vi } from 'vitest'

type Tag = { tag: string; props: Record<string, string> }
type HeadPlugin = { key: string; hooks: { 'tags:resolve': (context: { tags: Tag[] }) => void } }
type PluginSetup = { setup: (nuxtApp: unknown) => void }

describe('CSP nonce app plugin', () => {
    let context: Record<string, unknown>
    let used: HeadPlugin[]
    let plugin: PluginSetup
    let addCspNonce: (tags: Tag[], nonce: string) => void

    beforeEach(async () => {
        vi.resetModules()
        context = { cspNonce: 'n1' }
        used = []
        vi.stubGlobal('defineNuxtPlugin', (definition: PluginSetup) => definition)
        vi.stubGlobal('useRequestEvent', () => ({ context }))

        const module = await import('~/plugins/csp-nonce.server')
        plugin = module.default as unknown as PluginSetup
        addCspNonce = module.addCspNonce
    })

    function setup() {
        plugin.setup({ ssrContext: { head: { use: (headPlugin: HeadPlugin) => used.push(headPlugin) } } })
    }

    it('stamps scripts and script preloads, and nothing else', () => {
        const tags: Tag[] = [
            { tag: 'script', props: { type: 'importmap' } },
            { tag: 'script', props: { type: 'module', src: '/_nuxt/entry.js' } },
            { tag: 'script', props: { type: 'application/ld+json' } },
            { tag: 'link', props: { rel: 'modulepreload', href: '/_nuxt/page.js' } },
            { tag: 'link', props: { rel: 'preload', as: 'script', href: '/legacy.js' } },
            { tag: 'link', props: { rel: 'preload', as: 'font', href: '/_fonts/a.woff2' } },
            { tag: 'link', props: { rel: 'stylesheet', href: '/_nuxt/entry.css' } },
            { tag: 'meta', props: { name: 'description', content: '<script>alert(1)</script>' } },
        ]

        addCspNonce(tags, 'n1')

        expect(tags.map((tag) => tag.props.nonce)).toEqual(['n1', 'n1', 'n1', 'n1', 'n1', undefined, undefined, undefined])
        expect(tags[7]?.props.content).toBe('<script>alert(1)</script>')
    })

    it("hooks the request's head and marks the nonce applied", () => {
        setup()
        const tags: Tag[] = [{ tag: 'script', props: {} }]
        used[0]?.hooks['tags:resolve']({ tags })

        expect(used.map((headPlugin) => headPlugin.key)).toEqual(['csp-nonce'])
        expect(tags[0]?.props.nonce).toBe('n1')
        expect(context.cspNonceApplied).toBe(true)
    })

    it('does nothing without a nonce from the server', () => {
        context = {}
        setup()

        expect(used).toEqual([])
        expect(context.cspNonceApplied).toBeUndefined()
    })
})
