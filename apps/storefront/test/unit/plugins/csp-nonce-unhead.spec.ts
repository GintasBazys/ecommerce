import { createHead, renderSSRHead } from '@unhead/vue/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

type PluginSetup = { setup: (nuxtApp: unknown) => void }

// Renders a head the way Nuxt's server renderer fills it, with the real unhead, and checks that every
// script and script preload comes out with the nonce.
describe('CSP nonce with the real head renderer', () => {
    let plugin: PluginSetup

    beforeEach(async () => {
        vi.resetModules()
        vi.stubGlobal('defineNuxtPlugin', (definition: PluginSetup) => definition)
        vi.stubGlobal('useRequestEvent', () => ({ context: { cspNonce: 'n0nce+/=' } }))
        plugin = (await import('~/plugins/csp-nonce.server')).default as unknown as PluginSetup
    })

    it('puts the nonce on every script and modulepreload in the head and body', async () => {
        const head = createHead()
        plugin.setup({ ssrContext: { head } })

        head.push({
            script: [
                { type: 'importmap', innerHTML: { imports: { '#entry': '/_nuxt/entry.js' } } },
                { type: 'module', src: '/_nuxt/entry.js', crossorigin: '' },
                { type: 'application/ld+json', innerHTML: { '@context': 'https://schema.org' } },
                { type: 'module', src: '/_nuxt/late.js', tagPosition: 'bodyClose' },
            ],
            link: [
                { rel: 'modulepreload', href: '/_nuxt/page.js', crossorigin: '' },
                { rel: 'stylesheet', href: '/_nuxt/entry.css' },
            ],
        })
        head.push(
            { script: [{ id: '__NUXT_DATA__', type: 'application/json', innerHTML: '[]' }] },
            { tagPosition: 'bodyClose', tagPriority: 'high' }
        )

        const { headTags, bodyTags } = await renderSSRHead(head)
        const html = headTags + bodyTags
        const scripts = html.match(/<script\b[^>]*>/g) ?? []
        const preloads = html.match(/<link\b[^>]*rel="modulepreload"[^>]*>/g) ?? []

        expect(scripts).toHaveLength(5)
        expect(preloads).toHaveLength(1)
        for (const tag of [...scripts, ...preloads]) {
            expect(tag).toContain('nonce="n0nce+/="')
        }
        expect(html).toMatch(/<link\b(?![^>]*nonce)[^>]*rel="stylesheet"/)
    })
})
