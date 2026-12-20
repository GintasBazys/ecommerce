import { randomBytes } from "node:crypto"

// Content-Security-Policy for server-rendered pages, sent by server/plugins/csp.ts. The nonce reaches
// the page's script tags through unhead (app/plugins/csp-nonce.server.ts).
//
// Scripts are allowed by a per-request nonce plus 'strict-dynamic': Nuxt's inline scripts carry the
// nonce, and every script they load in turn (Nuxt chunks, Stripe.js, Turnstile, Google Analytics, Sentry) is
// trusted through them, so no script host needs listing. Cloudflare's JavaScript detections script is
// different: the edge inserts it into the HTML, so it only runs if Cloudflare copies the nonce from
// this header onto it, which Cloudflare documents for nonce-based policies.
// `https:` and 'unsafe-inline' are ignored by browsers that understand nonces and only keep older
// browsers working. Styles allow 'unsafe-inline' because Vue, useHead and the payment and challenge
// widgets set inline styles; style-src is not part of what makes a CSP effective against XSS.

export type CspConfig = {
    // NUXT_CSP_REPORT_ONLY=false enforces the policy.
    reportOnly: boolean
    // Where browsers send violation reports (NUXT_CSP_REPORT_URI); empty uses Sentry's security endpoint.
    reportUri: string
    // NUXT_CSP_TRUSTED_TYPES=true adds the report-only Trusted Types audit (see createCspHeaders).
    trustedTypes: boolean
    medusaUrl: string | undefined
    // Whether a Google Analytics measurement ID is set (NUXT_PUBLIC_GOOGLE_ANALYTICS_ID).
    googleAnalytics: boolean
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

// Where gtag.js sends hits: regional collection hosts (region1.google-analytics.com and the like) and
// Google's tag host. gtag.js itself loads through 'strict-dynamic'.
const GOOGLE_ANALYTICS_CONNECT_SOURCES = ["https://*.google-analytics.com", "https://*.analytics.google.com", "https://www.googletagmanager.com"]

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

// Sentry's security endpoint for a DSN, keeping any path before the project id the way the Sentry SDK
// does (https://<key>@<host>/<path>/<project> -> https://<host>/<path>/api/<project>/security/?sentry_key=<key>).
function sentrySecurityReportUri(dsn: string | undefined): string {
    try {
        const url = new URL(dsn || "")
        const segments = url.pathname.split("/").filter(Boolean)
        const projectId = segments.pop()

        if (!url.username || !projectId) {
            return ""
        }

        const prefix = segments.length ? `/${segments.join("/")}` : ""
        return `${url.origin}${prefix}/api/${projectId}/security/?sentry_key=${encodeURIComponent(url.username)}`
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
            toOrigin(config.sentryDsn),
            ...THIRD_PARTY_SOURCES["connect-src"],
            ...(config.googleAnalytics ? GOOGLE_ANALYTICS_CONNECT_SOURCES : [])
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
            `script-src 'nonce-${nonce}' 'strict-dynamic' https: 'unsafe-inline'`,
            ...otherDirectives
        ]
        // Trusted Types is an opt-in audit, always report-only, and only sent where its reports go somewhere.
        // Vue's v-html, useHead's JSON-LD and the third-party loaders still write strings to DOM sinks, so
        // every page logs violations to the console and sends reports; turn it on to collect them while
        // working towards enforcing it, not permanently.
        const trustedTypes = config.trustedTypes && reportUri ? [TRUSTED_TYPES] : []
        const headers: Record<string, string> = reportOnly
            ? { "Content-Security-Policy-Report-Only": [...policy, ...trustedTypes].join("; ") }
            : { "Content-Security-Policy": policy.join("; ") }

        if (!reportOnly && trustedTypes.length) {
            headers["Content-Security-Policy-Report-Only"] = [...trustedTypes, ...reporting].join("; ")
        }

        if (reportUri) {
            headers["Reporting-Endpoints"] = `${REPORT_GROUP}="${reportUri}"`
        }

        return headers
    }
}

// Pages carry a per-request nonce, so no shared cache may store them. The build (modules/csp.ts) and the
// response (server/plugins/csp.ts) apply the same rule: a page's Cache-Control must be private or
// no-store, and CDN-only cache headers are not allowed.
export const CDN_CACHE_HEADERS = ["CDN-Cache-Control", "Cloudflare-CDN-Cache-Control", "Surrogate-Control"]

export function isPrivateCacheControl(value: string | undefined): boolean {
    return /\b(?:private|no-store)\b/i.test(value ?? "")
}
