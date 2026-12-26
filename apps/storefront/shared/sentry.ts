// What Sentry may collect in the storefront, in the browser and on the server (GDPR). Sentry 11 collects all of
// these by default: page and API requests carry session cookies and customer details, and some page URLs do too
// (/reset-password has the shopper's email in its query, the social sign-in return page an OAuth code). The backend
// has the same settings in src/lib/error-reporting.ts.
export const SENTRY_DATA_COLLECTION = {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
    databaseQueryData: false,
    stackFrameVariables: false
}
