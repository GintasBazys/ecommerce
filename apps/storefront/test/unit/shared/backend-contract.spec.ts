import { describe, expect, it } from 'vitest'

// The backend keeps its own copies of two storefront facts: the shop's languages and the pages emails link to.
// They are not in a shared workspace package because the backend runs its compiled `src` and nothing in its
// toolchain compiles TypeScript from another package (Medusa's build, its Jest transform, and Node, which strips
// no types under node_modules). Both files are plain TypeScript with no Medusa imports, so they are checked here.
import { PAGE_PATHS } from '../../../../backend/src/lib/email'
import { SHOP_LANGUAGES as BACKEND_SHOP_LANGUAGES } from '../../../../backend/src/lib/locales'

import { LOCALIZED_PAGES } from '~~/i18n/pages'
import { SHOP_LANGUAGES } from '~~/shared/locales'

// A dynamic page's path without its last parameter: emails link to "/product" and add the handle.
const withoutParam = (path: string) => path.replace(/\/\[[^\]]+\]$/, '')

describe('backend and storefront agree', () => {
    it('on the shop languages', () => {
        expect(BACKEND_SHOP_LANGUAGES).toEqual(SHOP_LANGUAGES)
    })

    it.each(Object.entries(PAGE_PATHS.en))('on the %s page emails link to (%s)', (link, englishPath) => {
        const page = Object.values(LOCALIZED_PAGES).find(({ en }) => withoutParam(en) === englishPath)

        expect(page, `no storefront page at ${englishPath}`).toBeDefined()
        expect(PAGE_PATHS.lt[link as keyof typeof PAGE_PATHS.lt]).toBe(`/lt${withoutParam(page?.lt ?? '')}`)
    })
})
