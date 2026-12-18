import type { ShopLocale } from "~~/shared/locales"

// The language a shopper chose with the language switcher. Only that choice sets it, not opening a page in a
// language: a shopper who followed one /lt link and never picked a language keeps getting English at /.
// middleware/language-preference.global.ts sends unprefixed (English) URLs to the chosen language.
const LANGUAGE_PREFERENCE_COOKIE_KEY = "shop_locale"

export function useLanguagePreference() {
    return useCookie<ShopLocale | null>(LANGUAGE_PREFERENCE_COOKIE_KEY, {
        sameSite: "lax",
        path: "/",
        secure: process.env.NODE_ENV === "production",
        maxAge: 60 * 60 * 24 * 365
    })
}
