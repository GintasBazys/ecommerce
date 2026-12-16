import { beforeEach, vi } from 'vitest'

import { fakeI18nApp } from './utils/i18n'

// Unit tests run without Nuxt: app code that reads the language or translates gets English.
beforeEach(() => {
    vi.stubGlobal('useNuxtApp', fakeI18nApp)
    vi.stubGlobal('tryUseNuxtApp', fakeI18nApp)
})
