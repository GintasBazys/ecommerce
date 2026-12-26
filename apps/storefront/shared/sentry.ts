import type { ExhaustiveDataCollection } from "@sentry/nuxt"

// What Sentry may collect in the storefront, in the browser and on the server (GDPR). Sentry collects all of these
// by default: page and API requests carry session cookies and customer details, and some page URLs do too
// (/reset-password has the shopper's email in its query, the social sign-in return page an OAuth code). The type
// makes the type-check fail when an SDK update adds a category, so that each one is decided here.
const DATA_COLLECTION = {
    userInfo: false,
    cookies: false,
    httpHeaders: { request: false, response: false },
    httpBodies: [],
    urlQueryParams: false,
    graphQL: { document: false, variables: false },
    genAI: { inputs: false, outputs: false },
    mcp: { inputs: false, outputs: false },
    databaseQueryData: false,
    queues: false,
    stackFrameVariables: false,
    // Lines of our own source code around each stack frame: Sentry's default.
    frameContextLines: 5
} satisfies ExhaustiveDataCollection

type SentrySettings = { dsn?: string, environment?: string, release?: string }

// The options that the browser (app/plugins/sentry.client.ts) and the server (sentry.server.config.ts) share. Empty
// settings, which is what an unset runtime config value is, leave Sentry's own defaults.
export const sentryOptions = ({ dsn, environment, release }: SentrySettings) => ({
    dsn: dsn || undefined,
    environment: environment || undefined,
    release: release || undefined,
    // Traces a tenth of page loads and requests, to keep overhead and quota low.
    tracesSampleRate: 0.1,
    // Sentry 11 always enables logs; drop them so that only errors and traces are sent.
    beforeSendLog: () => null,
    dataCollection: DATA_COLLECTION
})
