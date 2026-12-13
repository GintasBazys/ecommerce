import { assertPagesAreNotCached, createCspHeaders, createCspNonce } from "#server/utils/csp"

// Sends a nonce-based Content-Security-Policy with every server-rendered page (see server/utils/csp.ts).
// The nonce is created before the page renders and stamped on its script tags by
// app/plugins/csp-nonce.server.ts, which reads it from the request context.
export default defineNitroPlugin((nitroApp) => {
    const config = useRuntimeConfig()
    assertPagesAreNotCached(config.nitro?.routeRules ?? {})

    const cspHeaders = createCspHeaders({
        reportOnly: config.csp.reportOnly,
        reportUri: config.csp.reportUri,
        medusaUrl: config.public.MEDUSA_URL,
        posthogHost: config.public.posthog.host,
        sentryDsn: config.public.sentry.dsn
    })

    nitroApp.hooks.hook("render:route", (_route, { event }) => {
        event.context.cspNonce = createCspNonce()
    })

    nitroApp.hooks.hook("render:html", (html, { event }) => {
        const nonce: unknown = event.context.cspNonce

        if (typeof nonce !== "string") {
            return
        }

        // Vite's preload helper reads the nonce from this tag when it adds modulepreload links at runtime.
        html.head.push(`<meta property="csp-nonce" nonce="${nonce}">`)

        for (const [name, value] of Object.entries(cspHeaders(nonce))) {
            setResponseHeader(event, name, value)
        }

        // Keeps shared caches (Cloudflare) from storing a page and its nonce.
        if (!getResponseHeader(event, "Cache-Control")) {
            setResponseHeader(event, "Cache-Control", "private")
        }
    })
})
