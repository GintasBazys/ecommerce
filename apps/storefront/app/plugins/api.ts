// `$api` calls this server's API with the page's language as `?locale=`, so the server can ask Medusa for product,
// cart, blog and homepage text in it and keep the cart's and customer's locale in step (getRequestLocale in
// server/utils/medusa-proxy.ts). App code calls the API only through `$api` and `useApi()`
// (composables/shared/useApi.ts); a lint rule turns away `$fetch`, `useFetch` and `useRequestFetch`.
//
// It is built on useRequestFetch(): while rendering on the server that calls the API in-process with this page
// request's headers (cookies included), and in the browser it is the plain `$fetch`. The language changes only
// with a full page load (LanguageSwitcher), so it is read once.
export default defineNuxtPlugin({
    name: "api",
    setup() {
        const api = useRequestFetch().create({ query: { locale: pageLanguage() } })
        return { provide: { api } }
    }
})
