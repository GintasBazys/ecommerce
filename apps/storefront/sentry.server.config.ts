import * as Sentry from "@sentry/nuxt"

import { sentryOptions } from "./shared/sentry"

Sentry.init({
    ...sentryOptions({
        dsn: process.env.NUXT_SENTRY_DSN || process.env.SENTRY_DSN || process.env.NUXT_PUBLIC_SENTRY_DSN,
        environment: process.env.NUXT_PUBLIC_SENTRY_ENVIRONMENT,
        release: process.env.NUXT_PUBLIC_SENTRY_RELEASE
    }),
    // Breadcrumbs repeat log lines, and those can quote Medusa's own messages with a customer's details.
    maxBreadcrumbs: 0
})
