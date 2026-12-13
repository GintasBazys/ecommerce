import { describe, expect, it } from 'vitest'

import { addCspNonce } from '~/utils/csp-nonce'

describe('addCspNonce', () => {
    it('stamps scripts and script preloads, and nothing else', () => {
        const tags = [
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
})
