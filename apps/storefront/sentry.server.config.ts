import * as Sentry from "@sentry/nuxt"

Sentry.init({
    dsn: process.env.NUXT_SENTRY_DSN || process.env.SENTRY_DSN || process.env.NUXT_PUBLIC_SENTRY_DSN || undefined,

    // Traces a tenth of requests, matching the client config, to keep overhead and quota low.
    tracesSampleRate: 0.1,

    // Enable logs to be sent to Sentry
    enableLogs: true,

    // No IP addresses, cookies or request bodies: server requests carry session cookies and
    // customer details, which must not leave the EU stack without consent (GDPR).
    sendDefaultPii: false,

    // Setting this option to true will print useful information to the console while you're setting up Sentry.
    debug: false
})
