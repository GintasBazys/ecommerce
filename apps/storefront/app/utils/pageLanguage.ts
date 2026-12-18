import { DEFAULT_SHOP_LANGUAGE } from "~~/shared/locales"

// The page's language tag ("en-US", "lt-LT") for Intl formatting and Medusa's translations, or English
// outside a Nuxt app (unit tests). The language changes only with a full page load (LanguageSwitcher).
export function pageLanguage(): string {
    return tryUseNuxtApp()?.$i18n.localeProperties.value.language ?? DEFAULT_SHOP_LANGUAGE
}

