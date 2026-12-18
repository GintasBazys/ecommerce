// The shop's languages, the one place that lists them: each locale code (the URL prefix, none for the default) and
// its language tag, used for Intl formatting and as Medusa's locale code. The default's text and handles are every
// Medusa record's own; other languages are translations. nuxt.config.ts builds its i18n locales from this, and the
// backend keeps the same record in apps/backend/src/lib/locales.ts (test/unit/shared/backend-contract.spec.ts).
export const SHOP_LANGUAGES = { en: "en-US", lt: "lt-LT" } as const

export type ShopLocale = keyof typeof SHOP_LANGUAGES
export type ShopLanguage = (typeof SHOP_LANGUAGES)[ShopLocale]

// The locale codes in order, default first (Object.keys widens them to string).
export const SHOP_LOCALES = Object.keys(SHOP_LANGUAGES) as ShopLocale[]

export const DEFAULT_SHOP_LOCALE = "en" satisfies ShopLocale
export const DEFAULT_SHOP_LANGUAGE = SHOP_LANGUAGES[DEFAULT_SHOP_LOCALE]

// Each language's name in itself, for the language switcher.
export const SHOP_LANGUAGE_NAMES: Record<ShopLocale, string> = { en: "English", lt: "Lietuvių" }

export function isShopLanguage(value: unknown): value is ShopLanguage {
    return Object.values<unknown>(SHOP_LANGUAGES).includes(value)
}

export function isShopLocale(value: unknown): value is ShopLocale {
    return SHOP_LOCALES.includes(value as ShopLocale)
}
