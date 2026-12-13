import { addCspNonce, createCspNonce, cspNonceMeta, getCspHeaders, postHogOrigins, removeInlineImageHandlers, sentrySecurityReportUri, toOrigin } from "#server/utils/csp"

// Sends a nonce-based Content-Security-Policy with every server-rendered page (see server/utils/csp.ts).
// The nonce is new for each response, so rendered HTML must never be cached and served again.
export default defineNitroPlugin((nitroApp) => {
    const config = useRuntimeConfig()
    const medusaOrigin = toOrigin(config.public.MEDUSA_URL)
    const connectOrigins = [
        medusaOrigin,
        ...postHogOrigins(config.public.posthog.host),
        toOrigin(config.public.sentry.dsn)
    ].filter((origin): origin is string => Boolean(origin))
    const reportUri = config.csp.reportUri || sentrySecurityReportUri(config.public.sentry.dsn)

    nitroApp.hooks.hook("render:html", (html, { event }) => {
        const nonce = createCspNonce()

        // Only the tags unhead and Nuxt render into the head and the end of the body get the nonce. The
        // body and bodyPrepend (which holds teleported components) are app content.
        html.head = [cspNonceMeta(nonce), ...html.head.map((chunk) => addCspNonce(chunk, nonce))]
        html.bodyAppend = html.bodyAppend.map((chunk) => addCspNonce(chunk, nonce))
        html.body = html.body.map(removeInlineImageHandlers)

        for (const header of getCspHeaders({
            nonce,
            reportOnly: config.csp.reportOnly,
            reportUri,
            connectOrigins,
            medusaOrigin
        })) {
            setResponseHeader(event, header.name, header.value)
        }
    })

    // Server components fetched during client-side navigation are inserted as HTML.
    nitroApp.hooks.hook("render:island", (island) => {
        island.html = removeInlineImageHandlers(island.html)
    })
})
