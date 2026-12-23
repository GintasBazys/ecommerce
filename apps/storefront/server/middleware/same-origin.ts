import { genericError } from "#server/utils/errors"

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"])

// Refuses an API request that another site makes the shopper's browser send, such as a form that signs them in to
// someone else's account. SameSite cookies do not cover that: signing in needs no cookie.
//
// Browsers send Origin with every such request. Without one the caller is not a browser on another site: it is a
// server or, while rendering a page, the storefront itself. Sec-Fetch-Site would not tell those apart, because
// rendering forwards the headers of the page visit, which say "cross-site" for a visitor coming from a search engine.
export default defineEventHandler((event) => {
    const origin = getHeader(event, "origin")

    if (!origin || SAFE_METHODS.has(event.method) || !event.path.startsWith("/api/")) {
        return
    }

    // A proxy may replace Host and pass the original on; another site's form cannot set either header. A sandboxed page
    // sends the origin "null", which is not a URL and so never matches.
    if (URL.parse(origin)?.host !== getRequestHost(event, { xForwardedHost: true })) {
        throw genericError(403)
    }
})
