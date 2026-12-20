import { CDN_CACHE_HEADERS, createCspHeaders, createCspNonce, isPrivateCacheControl } from "#server/utils/csp"

// Sends a nonce-based Content-Security-Policy with every server-rendered page (see server/utils/csp.ts).
// The nonce is created before the page renders and stamped on its script tags by
// app/plugins/csp-nonce.server.ts. Route rules that would break this fail the build (modules/csp.ts).
export default defineNitroPlugin((nitroApp) => {
    const config = useRuntimeConfig()
    const cspHeaders = createCspHeaders({
        reportOnly: config.csp.reportOnly,
        reportUri: config.csp.reportUri,
        trustedTypes: config.csp.trustedTypes === true,
        medusaUrl: config.public.medusaUrl,
        googleAnalytics: Boolean(config.public.googleAnalyticsId),
        sentryDsn: config.public.sentry.dsn
    })
    let warnedUnstamped = false

    nitroApp.hooks.hook("render:route", (_route, { event }) => {
        event.context.cspNonce = createCspNonce()
    })

    nitroApp.hooks.hook("render:html", (html, { event }) => {
        const nonce = event.context.cspNonce

        if (!nonce) {
            return
        }

        // Only a page whose rendered head scripts carry the nonce gets the policy; one the app did not
        // render (the SPA shell) would have every script blocked. Nuxt reads its own nonce the same way.
        if (!html.head.some((chunk) => chunk.includes(` nonce="${nonce}"`))) {
            if (!warnedUnstamped && !event.context.nuxt?.noSSR) {
                warnedUnstamped = true
                console.warn(`The CSP nonce was not applied to ${event.path}; sending the page without a Content-Security-Policy.`)
            }
            return
        }

        // Vite's preload helper reads the nonce from this tag when it adds modulepreload links at runtime.
        html.head.push(`<meta property="csp-nonce" nonce="${nonce}">`)

        for (const [name, value] of Object.entries(cspHeaders(nonce))) {
            setResponseHeader(event, name, value)
        }

        // No shared cache (Cloudflare) may store a page with its nonce.
        for (const name of CDN_CACHE_HEADERS) {
            removeResponseHeader(event, name)
        }

        const cacheControl = getResponseHeader(event, "Cache-Control")

        if (!isPrivateCacheControl(typeof cacheControl === "string" ? cacheControl : undefined)) {
            if (cacheControl && import.meta.dev) {
                console.warn(`Replacing Cache-Control "${String(cacheControl)}" on ${event.path} with "private": pages carry a per-request CSP nonce.`)
            }
            setResponseHeader(event, "Cache-Control", "private")
        }
    })
})
