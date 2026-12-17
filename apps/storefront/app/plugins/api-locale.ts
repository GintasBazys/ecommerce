import { STOREFRONT_LOCALE_HEADER } from "~~/shared/locales"

// Every request to this server's API carries the page's language, so the server can ask Medusa for product, cart,
// blog and homepage text in it and keep the cart's and customer's locale in step (getRequestLocale in
// server/utils/medusa-proxy.ts). Callers never pass it themselves, so no request can forget it. The language
// changes only with a full page load (LanguageSwitcher), so it is read once.
export default defineNuxtPlugin(() => {
    const language = pageLanguage()

    if (import.meta.server) {
        // While rendering, useFetch and useRequestFetch call the API in-process with this page request's headers
        // (Nuxt's createRequestFetch), so a header added to them reaches every one of those calls.
        useRequestEvent()?.headers.set(STOREFRONT_LOCALE_HEADER, language)
        return
    }

    // In the browser it goes in the URL rather than a header, so publicly cached responses (home content, blog)
    // are cached per language.
    globalThis.$fetch = globalThis.$fetch.create({
        onRequest({ request, options }) {
            if (typeof request === "string" && request.startsWith("/api/")) {
                options.query = { ...options.query, locale: language }
            }
        }
    })
})
