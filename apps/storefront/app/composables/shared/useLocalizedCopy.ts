import type { Locale } from "vue-i18n"

// Long page copy (help and policy pages) kept as one typed object per language next to the page that renders
// it, instead of hundreds of message keys; `Record<Locale, T>` makes a missing language a type error. Returns
// the copy for the page's language.
export function useLocalizedCopy<T>(copy: Record<Locale, T>): T {
    const { locale } = useI18n()

    return copy[locale.value]
}
