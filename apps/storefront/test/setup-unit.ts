import { beforeEach, vi } from 'vitest'

import { fakeNuxtApp } from './utils/i18n'

// Unit tests run without Nuxt: app code that reads the language or translates gets English, and API calls go
// through the global `$fetch` the test stubs. Nitro's cached functions run their function every time.
beforeEach(() => {
    vi.stubGlobal('useNuxtApp', fakeNuxtApp)
    vi.stubGlobal('tryUseNuxtApp', fakeNuxtApp)
    vi.stubGlobal('defineCachedFunction', <T>(fn: T) => fn)
})
