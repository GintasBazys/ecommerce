import { randomBytes } from "node:crypto"

// Content-Security-Policy for server-rendered pages, sent by server/plugins/csp.ts. The nonce reaches
// the page's script tags through unhead (app/plugins/csp-nonce.server.ts).
//
// Scripts are allowed by a per-request nonce plus 'strict-dynamic': Nuxt's inline scripts carry the
// nonce, and every script they load in turn (Nuxt chunks, Stripe.js, Turnstile, PostHog, Sentry,
// Cloudflare's challenge script) is trusted through them, so no script host needs listing.
// `https:` and 'unsafe-inline' are ignored by browsers that understand nonces and only keep older
// browsers working. Styles allow 'unsafe-inline' because Vue, useHead and the payment and challenge
// widgets set inline styles; style-src is not part of what makes a CSP effective against XSS.

export type CspConfig = {
    // Only `false` enforces the policy (NUXT_CSP_REPORT_ONLY=false); anything else keeps it report-only.
    reportOnly: unknown
    // Where browsers send violation reports (NUXT_CSP_REPORT_URI); empty uses Sentry's security endpoint.
    reportUri: string
    medusaUrl: string | undefined
    posthogHost: string | undefined
    sentryDsn: string | undefined
}

// Third-party hosts the page talks to directly, by directive. Scripts need none (see above).
const THIRD_PARTY_SOURCES = {
    "frame-src": [
        // Stripe: Payment Element, Link and 3D Secure challenge frames.
        "https://js.stripe.com",
        "https://*.js.stripe.com",
        "https://hooks.stripe.com",
        // Cloudflare Turnstile widget.
        "https://challenges.cloudflare.com"
    ],
    "connect-src": [
        // Stripe.js: the payments API (api.stripe.com) and its telemetry hosts.
        "https://*.stripe.com"
    ]
}

// @nuxt/image renders `onerror="this.setAttribute('data-error', 1)"` on every <img> during SSR, so it
// can still emit `error` for images that failed before hydration. Allowed by hash, as inline handlers
// need 'unsafe-hashes'; a test pins the hash to the handler text.
const NUXT_IMG_ERROR_HANDLER_HASH = "'sha256-bwK6T5wZVTANitXbrTsel7kl/PyCjCd/Dq5Qoz3imjM='"

const TRUSTED_TYPES = "require-trusted-types-for 'script'"
const REPORT_GROUP = "csp-endpoint"
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"])

export function createCspNonce(): string {
    return randomBytes(16).toString("base64")
}

// The origin of an http(s) URL, or null.
function toOrigin(value: string | undefined): string | null {
    try {
        const url = new URL(value || "")
        return url.protocol === "https:" || url.protocol === "http:" ? url.origin : null
    } catch {
        return null
    }
}

// PostHog loads its extensions from a sibling assets host (eu.i.posthog.com -> eu-assets.i.posthog.com).
function postHogOrigins(host: string | undefined): string[] {
    const origin = toOrigin(host)

    if (!origin) {
        return []
    }

    const cloud = /^https:\/\/(eu|us)\.i\.posthog\.com$/.exec(origin)
    return cloud ? [origin, `https://${cloud[1]}-assets.i.posthog.com`] : [origin]
}

// Sentry's security endpoint for a DSN (https://<key>@<host>/<project> -> https://<host>/api/<project>/security/?sentry_key=<key>).
function sentrySecurityReportUri(dsn: string | undefined): string {
    try {
        const url = new URL(dsn || "")
        const projectId = url.pathname.split("/").filter(Boolean).pop()
        return url.username && projectId ? `${url.origin}/api/${projectId}/security/?sentry_key=${encodeURIComponent(url.username)}` : ""
    } catch {
        return ""
    }
}

// A configured report endpoint must be an https URL (http only on this machine); otherwise reports go
// to Sentry, the same as when none is configured.
function resolveReportUri(configured: string, sentryDsn: string | undefined): string {
    const fallback = sentrySecurityReportUri(sentryDsn)

    if (!configured) {
        return fallback
    }

    try {
        const url = new URL(configured)

        if (url.protocol === "https:" || (url.protocol === "http:" && LOCAL_HOSTS.has(url.hostname))) {
            return url.href
        }
    } catch {
        // An unparseable URL gets the same warning.
    }

    console.warn("NUXT_CSP_REPORT_URI must be an https URL; sending CSP reports to the Sentry DSN instead.")
    return fallback
}

function directive(name: string, sources: (string | null)[]): string {
    return [name, ...new Set(sources.filter((source): source is string => Boolean(source)))].join(" ")
}

// Resolves the configuration once and returns the headers for a page with the given nonce.
export function createCspHeaders(config: CspConfig): (nonce: string) => Record<string, string> {
    const reportOnly = config.reportOnly !== false
    const reportUri = resolveReportUri(config.reportUri, config.sentryDsn)
    const medusaOrigin = toOrigin(config.medusaUrl)
    const reporting = reportUri ? [`report-uri ${reportUri}`, `report-to ${REPORT_GROUP}`] : []
    const otherDirectives = [
        "style-src 'self' 'unsafe-inline'",
        // Product images come from whichever storage the backend uses; an image cannot run script.
        directive("img-src", ["'self'", "data:", "blob:", "https:", medusaOrigin]),
        "font-src 'self' data:",
        directive("connect-src", [
            "'self'",
            medusaOrigin,
            ...postHogOrigins(config.posthogHost),
            toOrigin(config.sentryDsn),
            ...THIRD_PARTY_SOURCES["connect-src"]
        ]),
        directive("frame-src", THIRD_PARTY_SOURCES["frame-src"]),
        "worker-src 'self' blob:",
        "manifest-src 'self'",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'self'",
        "frame-ancestors 'self'",
        ...reporting
    ]

    return (nonce) => {
        const policy = [
            "default-src 'self'",
            `script-src 'nonce-${nonce}' 'strict-dynamic' 'unsafe-hashes' ${NUXT_IMG_ERROR_HANDLER_HASH} https: 'unsafe-inline'`,
            ...otherDirectives
        ]
        // Trusted Types is always report-only: Vue's v-html, useHead's JSON-LD and the third-party
        // loaders still write strings to DOM sinks, and the reports show which need a policy first.
        const headers: Record<string, string> = reportOnly
            ? { "Content-Security-Policy-Report-Only": [...policy, TRUSTED_TYPES].join("; ") }
            : {
                  "Content-Security-Policy": policy.join("; "),
                  "Content-Security-Policy-Report-Only": [TRUSTED_TYPES, ...reporting].join("; ")
              }

        if (reportUri) {
            headers["Reporting-Endpoints"] = `${REPORT_GROUP}="${reportUri}"`
        }

        return headers
    }
}

// The nonce changes with every response, so server-rendered HTML must never be cached and served again.
// Throws when a route rule would cache or prerender a page. Assets, API routes and files are left alone.
export function assertPagesAreNotCached(routeRules: Record<string, Record<string, unknown>>): void {
    for (const [path, rules] of Object.entries(routeRules)) {
        const isPage = !/^\/(?:_nuxt|_ipx|api|__[^/]*)(?:\/|$)/.test(path) && !/\.[a-z0-9]+$/i.test(path)

        for (const key of ["cache", "swr", "isr", "prerender"]) {
            if (isPage && rules[key]) {
                throw new Error(`Route rule "${path}" sets ${key}, which would serve one CSP nonce to many visitors.`)
            }
        }
    }
}
