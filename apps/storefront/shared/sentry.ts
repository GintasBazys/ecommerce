import type { ExhaustiveDataCollection } from "@sentry/nuxt"

// What Sentry may collect in the storefront, in the browser and on the server (GDPR). Sentry collects all of these
// by default: page and API requests carry session cookies and customer details, and some page URLs do too
// (/reset-password has the shopper's email in its query, the social sign-in return page an OAuth code). The type
// makes the type-check fail when an SDK update adds a category, so that each one is decided here.
export const SENTRY_DATA_COLLECTION = {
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
