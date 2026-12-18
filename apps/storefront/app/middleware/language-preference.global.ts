import { useLanguagePreference } from "~/composables/shared/useLanguagePreference"
import { DEFAULT_SHOP_LOCALE, isShopLocale, SHOP_LOCALES } from "~~/shared/locales"

// Brings a shopper back to the language they chose with the switcher: an unprefixed (English) URL, typed or
// opened in a new tab, redirects to the same page in that language (/about → /lt/apie-mus). Product, category
// and blog pages then move to their handle in that language (useLocalizedRouteSlug).
// Only the server's first response redirects. Links inside the site already carry the page's language, and the
// switcher's links are full page loads, so they reach the server too. Search engines send no cookie, so every URL
// keeps its own language for them.
export default defineNuxtRouteMiddleware((to) => {
    const preferred = import.meta.server ? useLanguagePreference().value : null

    if (!isShopLocale(preferred) || preferred === DEFAULT_SHOP_LOCALE || hasLocalePrefix(to.path)) {
        return undefined
    }

    const target = useLocaleRoute()(to.fullPath, preferred)
    return target && target.fullPath !== to.fullPath ? navigateTo(target.fullPath, { redirectCode: 302 }) : undefined
})

function hasLocalePrefix(path: string): boolean {
    return SHOP_LOCALES.some((code) => code !== DEFAULT_SHOP_LOCALE && (path === `/${code}` || path.startsWith(`/${code}/`)))
}
