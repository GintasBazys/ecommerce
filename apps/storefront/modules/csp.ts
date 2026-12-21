
import { defineNuxtModule } from "nuxt/kit"

import { CDN_CACHE_HEADERS, isPrivateCacheControl } from "../server/utils/csp"

import type { NitroRouteConfig } from "nitropack/types"

// Build-time side of the storefront's Content-Security-Policy (server/plugins/csp.ts): its runtime config
// defaults, and a check that fails the build on page route rules the per-request nonce cannot support.

// Route rules that would break the nonce on pages. Assets, API routes and files are left alone, including
// every public asset folder (assetBaseURLs, such as @nuxt/fonts' /_fonts), which is served before any page renders.
// - cache, swr, isr, prerender, or a Cache-Control that is not private or no-store, would let one nonce
//   reach many visitors; so would a CDN-only cache header.
// - ssr: false renders the SPA shell without the app, so app/plugins/csp-nonce.server.ts never stamps the
//   nonce on its scripts.
export function assertRouteRulesSupportCsp(routeRules: Record<string, NitroRouteConfig | undefined>, assetBaseURLs: string[] = []): void {
    const assetPrefixes = assetBaseURLs.map((baseURL) => `/${baseURL.replace(/^\/+|\/+$/g, "")}`).filter((prefix) => prefix !== "/")
    const isAssetPath = (path: string): boolean => assetPrefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))

    for (const [path, rules = {}] of Object.entries(routeRules)) {
        if (/^\/(?:_nuxt|_ipx|api|__[^/]*)(?:\/|$)/.test(path) || /\.[a-z0-9]+$/i.test(path) || isAssetPath(path)) {
            continue
        }

        const problems: string[] = (["cache", "swr", "isr", "prerender"] as const).filter((key) => rules[key])

        if (rules.ssr === false) {
            problems.push("ssr: false")
        }

        for (const [name, value] of Object.entries(rules.headers ?? {})) {
            if (CDN_CACHE_HEADERS.some((header) => header.toLowerCase() === name.toLowerCase())) {
                problems.push(`a ${name} header`)
            } else if (name.toLowerCase() === "cache-control" && !isPrivateCacheControl(String(value))) {
                problems.push(`Cache-Control "${String(value)}"`)
            }
        }

        if (problems.length) {
            throw new Error(`Route rule "${path}" sets ${problems.join(", ")}, which the per-request CSP nonce does not support.`)
        }
    }
}

export default defineNuxtModule({
    meta: { name: "storefront-csp" },
    setup(_options, nuxt) {
        // Report-only until reports are clean; NUXT_CSP_REPORT_ONLY=false enforces it. NUXT_CSP_REPORT_URI
        // overrides where violation reports go, which is Sentry's security endpoint for the public DSN by default.
        // NUXT_CSP_TRUSTED_TYPES=true turns on the report-only Trusted Types audit.
        nuxt.options.runtimeConfig.csp ??= { reportOnly: true, reportUri: "", trustedTypes: false }

        // The first hook that sees the route rules Nuxt and modules add while Nitro starts. Nuxt's payload
        // rules (`*/_payload.json`) come later; they copy page rules and are files, so the check skips them.
        nuxt.hook("nitro:build:before", (nitro) => {
            assertRouteRulesSupportCsp(
                nitro.options.routeRules,
                nitro.options.publicAssets.map((asset) => asset.baseURL ?? "")
            )
        })
    }
})
