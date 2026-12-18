import { DEFAULT_SHOP_LANGUAGE, type ShopLanguage } from "./locales"

// A record's URL handle in each language, keyed by Medusa locale code ("en-US", "lt-LT"), as Medusa's
// GET /store/localized-handles returns it. "en-US" is always present: it is the record's own handle, used in
// every language without one of its own.
export type LocalizedHandles = Record<string, string>

export type LocalizedHandleEntityType = "product" | "product_category" | "blog_post" | "blog_category"

// The all-products listing is a storefront page, not a Medusa category, so its handle per language is
// kept here: /category/all-products and /lt/kategorija/visos-prekes.
export const ALL_PRODUCTS_HANDLES: Record<ShopLanguage, string> = { "en-US": "all-products", "lt-LT": "visos-prekes" }

export function isAllProductsHandle(handle: string): boolean {
    return Object.values(ALL_PRODUCTS_HANDLES).includes(handle)
}

// The handle a page in `language` (a Medusa locale code) should use.
export function handleForLanguage(handles: LocalizedHandles, language: string | undefined): string | undefined {
    return (language ? handles[language] : undefined) ?? handles[DEFAULT_SHOP_LANGUAGE]
}
