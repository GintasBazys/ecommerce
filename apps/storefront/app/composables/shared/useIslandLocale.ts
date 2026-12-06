import type { AppLocale } from "~/utils/locale"

// Server islands render in a request of their own, where the locale route middleware does not run, so the
// store would fall back to the locale cookie. The page passes its locale in as a prop (which also keeps the
// island cache separate per locale) and the island adopts it before building any localized links.
export function useIslandLocale(locale: AppLocale): void {
    useLocaleStore().currentLocale = locale
}
