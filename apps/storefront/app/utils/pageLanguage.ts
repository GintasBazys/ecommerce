import { DEFAULT_LOCALE } from "~~/shared/locales"

// The page's language tag ("en-US", "lt-LT") for Intl formatting and Medusa's translations, or English
// outside a Nuxt app (unit tests). The language changes only with a full page load (LanguageSwitcher).
export function pageLanguage(): string {
    return tryUseNuxtApp()?.$i18n.localeProperties.value.language ?? DEFAULT_LOCALE.language
}

// A URL of this storefront's API with the page's language as `?locale=`, for app/plugins/api-locale.ts; any
// other URL unchanged.
export function withPageLanguage(url: string, language: string, origin: string): string {
    const parsed = new URL(url, origin)
    if (parsed.origin !== origin || !parsed.pathname.startsWith("/api/")) {
        return url
    }

    parsed.searchParams.set("locale", language)
    // A relative URL stays relative, as the caller wrote it.
    return url.startsWith("/") ? `${parsed.pathname}${parsed.search}${parsed.hash}` : parsed.href
}
