// Google's gtag.js globals, defined by app/utils/google-analytics.ts once the shopper accepts analytics cookies.
declare global {
    interface Window {
        dataLayer?: unknown[]
        gtag?: (...args: unknown[]) => void
    }
}

export {}
