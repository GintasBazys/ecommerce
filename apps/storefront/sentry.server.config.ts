import * as Sentry from "@sentry/nuxt"

Sentry.init({
    dsn: process.env.NUXT_SENTRY_DSN || process.env.SENTRY_DSN || process.env.NUXT_PUBLIC_SENTRY_DSN || undefined,

    // Traces a tenth of requests, matching the client config, to keep overhead and quota low.
    tracesSampleRate: 0.1,

    // No IP addresses, cookies, headers, request bodies or local variables: server requests carry
    // session cookies and customer details, which must not leave the EU stack without consent
    // (GDPR). Sentry 11 collects all of these by default, so each is turned off explicitly.
    dataCollection: {
        userInfo: false,
        cookies: false,
        httpHeaders: false,
        httpBodies: [],
        stackFrameVariables: false
    },

    // Setting this option to true will print useful information to the console while you're setting up Sentry.
    debug: false
})
