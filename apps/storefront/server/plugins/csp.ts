import { createCspHeaders, createCspNonce } from "#server/utils/csp"

// Sends a nonce-based Content-Security-Policy with every server-rendered page (see server/utils/csp.ts).
// The nonce is created before the page renders and stamped on its script tags by
// app/plugins/csp-nonce.server.ts, which reads it from the request context and marks it applied.
// Route rules that would break this are refused at build time (server/utils/csp-route-rules.ts).
export default defineNitroPlugin((nitroApp) => {
    const config = useRuntimeConfig()
    const cspHeaders = createCspHeaders({
        reportOnly: config.csp.reportOnly,
        reportUri: config.csp.reportUri,
        medusaUrl: config.public.MEDUSA_URL,
        posthogHost: config.public.posthog.host,
        sentryDsn: config.public.sentry.dsn
    })
    let warnedUnapplied = false

    nitroApp.hooks.hook("render:route", (_route, { event }) => {
        event.context.cspNonce = createCspNonce()
    })

    nitroApp.hooks.hook("render:html", (html, { event }) => {
        const nonce: unknown = event.context.cspNonce

        if (typeof nonce !== "string") {
            return
        }

        // A page the app did not render (no nonce on its scripts) would have every script blocked.
        if (event.context.cspNonceApplied !== true) {
            if (!warnedUnapplied) {
                warnedUnapplied = true
                console.warn(`No CSP nonce was applied to ${event.path}; sending the page without a Content-Security-Policy.`)
            }
            return
        }

        // Vite's preload helper reads the nonce from this tag when it adds modulepreload links at runtime.
        html.head.push(`<meta property="csp-nonce" nonce="${nonce}">`)

        for (const [name, value] of Object.entries(cspHeaders(nonce))) {
            setResponseHeader(event, name, value)
        }

        // A shared cache (Cloudflare) must never store a page with its nonce: anything but a private or
        // no-store Cache-Control a page or route rule set is replaced.
        const cacheControl = getResponseHeader(event, "Cache-Control")

        if (typeof cacheControl !== "string" || !/\b(?:private|no-store)\b/i.test(cacheControl)) {
            if (cacheControl && import.meta.dev) {
                console.warn(`Replacing Cache-Control "${cacheControl}" on ${event.path} with "private": pages carry a per-request CSP nonce.`)
            }
            setResponseHeader(event, "Cache-Control", "private")
        }
    })
})
