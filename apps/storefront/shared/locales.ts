// The storefront's languages, the one place that lists them: `code` is the URL prefix (none for the default,
// English), `language` the tag used for Intl formatting and as Medusa's locale code. The first is the default:
// every Medusa record's own text and handle are in it. nuxt.config.ts builds its i18n locales from this list, and
// the backend keeps the same list in apps/backend/src/lib/locales.ts (test/unit/shared/backend-contract.spec.ts).
export const STOREFRONT_LOCALES = [
    { code: "en", language: "en-US", name: "English", file: "en.json" },
    { code: "lt", language: "lt-LT", name: "Lietuvių", file: "lt.json" }
] as const

export type StorefrontLocaleCode = (typeof STOREFRONT_LOCALES)[number]["code"]
export type StorefrontLanguage = (typeof STOREFRONT_LOCALES)[number]["language"]

export const DEFAULT_LOCALE = STOREFRONT_LOCALES[0]

export function languageOf(code: StorefrontLocaleCode): StorefrontLanguage {
    return STOREFRONT_LOCALES.find((locale) => locale.code === code)!.language
}

// The page's language on API requests made while rendering on the server (app/plugins/api-locale.ts).
export const STOREFRONT_LOCALE_HEADER = "x-storefront-locale"

export function isStorefrontLanguage(value: unknown): value is StorefrontLanguage {
    return STOREFRONT_LOCALES.some(({ language }) => language === value)
}
