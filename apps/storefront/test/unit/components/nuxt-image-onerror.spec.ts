import { readFileSync, realpathSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

// The Content-Security-Policy blocks inline event handlers, so Shared/NuxtImage drops the onerror handler
// NuxtImg renders during SSR by passing onerror: undefined. That only works while NuxtImg spreads the
// caller's attributes after its own handler. The test environment does not compile NuxtImg for the server,
// so this reads the sources instead of rendering.
const storefront = fileURLToPath(new URL('../../../', import.meta.url))
const imageComponents = join(dirname(realpathSync(join(storefront, 'node_modules/@nuxt/image/package.json'))), 'dist/runtime/components')

describe('NuxtImg inline onerror', () => {
    it('is overridable: NuxtImg spreads the caller attributes after its server onerror', () => {
        const source = readFileSync(join(imageComponents, 'NuxtImg.vue'), 'utf8')
        const handler = source.indexOf('onerror: "this.setAttribute')
        const callerAttrs = source.indexOf('...attrs', handler)

        expect(handler).toBeGreaterThan(-1)
        expect(callerAttrs).toBeGreaterThan(handler)
    })

    it('is overridden by Shared/NuxtImage before it forwards the remaining attributes', () => {
        const wrapper = readFileSync(join(storefront, 'app/components/Shared/NuxtImage.vue'), 'utf8')
        const override = wrapper.indexOf(':onerror="undefined"')

        expect(override).toBeGreaterThan(-1)
        expect(wrapper.indexOf('v-bind="$attrs"')).toBeGreaterThan(override)
    })
})
