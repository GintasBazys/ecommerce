import { describe, expect, it } from 'vitest'

import { PAGES, pageRouteName } from '~~/i18n/pages'

// AppShell finds the current page's robots mark by route name (isIndexablePage), so each page's derived name must
// be the router's.
describe('page route names', () => {
    it('match the router for every page in i18n/pages.ts', () => {
        const routeNames = new Set(useRouter().getRoutes().map((route) => String(route.name)))
        const missing = Object.keys(PAGES).filter((key) => !routeNames.has(`${pageRouteName(key)}___en`))

        expect(missing).toEqual([])
    })
})
