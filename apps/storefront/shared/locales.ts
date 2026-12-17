// The storefront's languages: `code` is the URL prefix (none for the default, English), `language` the tag used
// for Intl formatting and as Medusa's locale code. nuxt.config.ts builds its i18n locales from this list.
export const STOREFRONT_LOCALES = [
    { code: "en", language: "en-US", name: "English", file: "en.json" },
    { code: "lt", language: "lt-LT", name: "Lietuvių", file: "lt.json" }
] as const

export type StorefrontLanguage = (typeof STOREFRONT_LOCALES)[number]["language"]

// The page's language on API requests made while rendering on the server (app/plugins/api-locale.ts).
export const STOREFRONT_LOCALE_HEADER = "x-storefront-locale"

export function isStorefrontLanguage(value: unknown): value is StorefrontLanguage {
    return STOREFRONT_LOCALES.some(({ language }) => language === value)
}
