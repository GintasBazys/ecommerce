import { describe, expect, it } from 'vitest'

// The backend's own copies of storefront facts. They are plain TypeScript with no Medusa imports, so they can be
// checked here against the storefront's.
import { PAGE_PATHS } from '../../../../backend/src/lib/email'
import { SHOP_LOCALES } from '../../../../backend/src/lib/locales'

import { LOCALIZED_PAGES } from '~~/i18n/pages'
import { STOREFRONT_LOCALES } from '~~/shared/locales'

// Each email link's storefront page file; a product link is the product page without its handle.
const EMAIL_LINK_PAGES: Record<keyof (typeof PAGE_PATHS)['en'], string> = {
    account: 'account/index',
    accountOrders: 'account/orders/index',
    orderStatus: 'order-status/index',
    product: 'product/[id]',
    returns: 'returns',
    shipping: 'shipping',
    contact: 'contact',
    privacy: 'privacy',
    resetPassword: 'reset-password',
}

describe('backend and storefront agree', () => {
    it('on the shop languages', () => {
        expect(SHOP_LOCALES.map(({ code, language }) => ({ code, language })))
            .toEqual(STOREFRONT_LOCALES.map(({ code, language }) => ({ code, language })))
    })

    it.each(Object.entries(EMAIL_LINK_PAGES))('on the path of the %s page emails link to', (link, pageKey) => {
        const page = LOCALIZED_PAGES[pageKey]
        const withoutParam = (path: string) => path.replace(/\/\[[^\]]+\]$/, '')
        const key = link as keyof typeof EMAIL_LINK_PAGES

        expect(page, `${pageKey} is not in i18n/pages.ts`).toBeDefined()
        expect(PAGE_PATHS.en[key]).toBe(withoutParam(page!.en))
        expect(PAGE_PATHS.lt[key]).toBe(`/lt${withoutParam(page!.lt)}`)
    })
})
