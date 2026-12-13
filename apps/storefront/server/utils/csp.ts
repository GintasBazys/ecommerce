import { randomBytes } from "node:crypto"

// Content-Security-Policy for server-rendered pages, built per request by server/plugins/csp.ts.
//
// Scripts are allowed by a per-request nonce plus 'strict-dynamic': the inline Nuxt scripts carry the
// nonce, and every script they load in turn (Nuxt chunks, Stripe.js, Turnstile, PostHog, Sentry,
// Cloudflare's challenge script) is trusted through them, so no script host needs listing.
// `https:` and 'unsafe-inline' are ignored by browsers that understand nonces and only keep older
// browsers working. Styles allow 'unsafe-inline' because Vue, useHead and the payment and challenge
// widgets set inline styles; style-src is not part of what makes a CSP effective against XSS.

export type CspOptions = {
    nonce: string
    // Send Content-Security-Policy-Report-Only instead of enforcing (NUXT_CSP_REPORT_ONLY).
    reportOnly: boolean
    // Where browsers send violation reports; empty sends none.
    reportUri: string
    // Origins the browser calls directly besides this site (Medusa, PostHog, Sentry).
    connectOrigins: string[]
    // Medusa's own origin, which serves uploaded images (http://localhost:9000 in development).
    medusaOrigin: string | null
}

export type CspHeader = {
    name: "Content-Security-Policy" | "Content-Security-Policy-Report-Only" | "Reporting-Endpoints"
    value: string
}

const REPORT_GROUP = "csp-endpoint"

const STRIPE_FRAMES = ["https://js.stripe.com", "https://*.js.stripe.com", "https://hooks.stripe.com"]
const TURNSTILE_ORIGIN = "https://challenges.cloudflare.com"

export function createCspNonce(): string {
    return randomBytes(16).toString("base64")
}

// The origin of a URL, or null when it is empty or not http(s).
export function toOrigin(value: string | null | undefined): string | null {
    if (!value) {
        return null
    }

    try {
        const url = new URL(value)
        return url.protocol === "https:" || url.protocol === "http:" ? url.origin : null
    } catch {
        return null
    }
}

// PostHog loads its extensions from a sibling assets host (eu.i.posthog.com -> eu-assets.i.posthog.com).
export function postHogOrigins(host: string | null | undefined): string[] {
    const origin = toOrigin(host)

    if (!origin) {
        return []
    }

    const cloud = /^https:\/\/(eu|us)\.i\.posthog\.com$/.exec(origin)
    return cloud ? [origin, `https://${cloud[1]}-assets.i.posthog.com`] : [origin]
}

// Sentry's security endpoint for a DSN (https://<key>@<host>/<project> -> https://<host>/api/<project>/security/?sentry_key=<key>).
export function sentrySecurityReportUri(dsn: string | null | undefined): string {
    if (!dsn) {
        return ""
    }

    try {
        const url = new URL(dsn)
        const projectId = url.pathname.split("/").filter(Boolean).pop()

        if (!url.username || !projectId) {
            return ""
        }

        return `${url.origin}/api/${projectId}/security/?sentry_key=${encodeURIComponent(url.username)}`
    } catch {
        return ""
    }
}

function directive(name: string, sources: string[]): string {
    return [name, ...new Set(sources)].join(" ")
}

function reportDirectives(reportUri: string): string[] {
    return reportUri ? [`report-uri ${reportUri}`, `report-to ${REPORT_GROUP}`] : []
}

// Not enforced yet: Vue's v-html, useHead's JSON-LD and the third-party scripts still write strings to
// DOM sinks. Reports show which ones need a Trusted Types policy before this can be enforced.
const TRUSTED_TYPES = "require-trusted-types-for 'script'"

export function buildContentSecurityPolicy(options: Omit<CspOptions, "reportOnly">): string {
    return [
        "default-src 'self'",
        `script-src 'nonce-${options.nonce}' 'strict-dynamic' https: 'unsafe-inline'`,
        "style-src 'self' 'unsafe-inline'",
        // Product images come from whichever storage the backend uses; an image cannot run script.
        directive("img-src", ["'self'", "data:", "blob:", "https:", ...(options.medusaOrigin ? [options.medusaOrigin] : [])]),
        "font-src 'self' data:",
        directive("connect-src", ["'self'", ...options.connectOrigins, "https://api.stripe.com", "https://*.stripe.com"]),
        directive("frame-src", [...STRIPE_FRAMES, TURNSTILE_ORIGIN]),
        "worker-src 'self' blob:",
        "manifest-src 'self'",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'self'",
        "frame-ancestors 'self'",
        ...reportDirectives(options.reportUri)
    ].join("; ")
}

// The headers for one page. Trusted Types is always report-only: with an enforced CSP it goes out in a
// second, report-only header, so it can be watched without blocking anything.
export function getCspHeaders(options: CspOptions): CspHeader[] {
    const policy = buildContentSecurityPolicy(options)
    const headers: CspHeader[] = options.reportOnly
        ? [{ name: "Content-Security-Policy-Report-Only", value: `${policy}; ${TRUSTED_TYPES}` }]
        : [
              { name: "Content-Security-Policy", value: policy },
              { name: "Content-Security-Policy-Report-Only", value: [TRUSTED_TYPES, ...reportDirectives(options.reportUri)].join("; ") }
          ]

    if (options.reportUri) {
        headers.push({ name: "Reporting-Endpoints", value: `${REPORT_GROUP}="${options.reportUri}"` })
    }

    return headers
}

const SCRIPT_WITHOUT_NONCE = /<script\b(?![^>]*\snonce=)/gi
const PRELOAD_WITHOUT_NONCE = /<link\b(?=[^>]*\srel="(?:modulepreload|preload)")(?![^>]*\snonce=)/gi

// Adds the nonce to the script and preload tags in markup Nuxt and unhead render (head and body
// scripts). Never call it on page content: a <script> that reached the page body through v-html would
// otherwise be allowed to run.
export function addCspNonce(markup: string, nonce: string): string {
    return markup.replace(SCRIPT_WITHOUT_NONCE, `<script nonce="${nonce}"`).replace(PRELOAD_WITHOUT_NONCE, `<link nonce="${nonce}"`)
}

// @nuxt/image renders this inline handler on every <img> during SSR to notice images that fail before
// hydration. A CSP without 'unsafe-inline' blocks it and reports each one; the one component that needs
// pre-hydration failures (HomeCategoryTiles) checks the images itself on mount.
// Vue escapes the quotes as &#39; in some render paths (server components such as the footer).
const NUXT_IMG_ONERROR = / onerror="this\.setAttribute\((?:'|&#39;)data-error(?:'|&#39;), 1\)"/g

export function removeInlineImageHandlers(markup: string): string {
    return markup.replace(NUXT_IMG_ONERROR, "")
}

// Vite's preload helper reads the nonce from this tag when it adds <link rel="modulepreload"> at runtime.
export function cspNonceMeta(nonce: string): string {
    return `<meta property="csp-nonce" nonce="${nonce}">`
}
