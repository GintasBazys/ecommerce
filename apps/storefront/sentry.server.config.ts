import * as Sentry from "@sentry/nuxt"

import { SENTRY_DATA_COLLECTION } from "./shared/sentry"

Sentry.init({
    dsn: process.env.NUXT_SENTRY_DSN || process.env.SENTRY_DSN || process.env.NUXT_PUBLIC_SENTRY_DSN || undefined,
    environment: process.env.NUXT_PUBLIC_SENTRY_ENVIRONMENT || undefined,
    release: process.env.NUXT_PUBLIC_SENTRY_RELEASE || undefined,

    // Traces a tenth of requests, matching the client config, to keep overhead and quota low.
    tracesSampleRate: 0.1,

    dataCollection: SENTRY_DATA_COLLECTION,
    // Breadcrumbs repeat log lines, and those can quote Medusa's own messages with a customer's details.
    maxBreadcrumbs: 0,

    // Setting this option to true will print useful information to the console while you're setting up Sentry.
    debug: false
})
