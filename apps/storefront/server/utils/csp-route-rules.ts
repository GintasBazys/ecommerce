// Route rules that would break the per-request CSP nonce (server/plugins/csp.ts) on pages. Runs at build
// time from nuxt.config.ts, so a build fails instead of shipping them. Assets, API routes and files are
// left alone.
//
// - cache, swr, isr, prerender and a public or s-maxage Cache-Control would serve one nonce to many visitors.
// - ssr: false renders the SPA shell without the app, so app/plugins/csp-nonce.server.ts never stamps the
//   nonce on its scripts.
type RouteRule = {
    cache?: unknown
    swr?: unknown
    isr?: unknown
    prerender?: unknown
    ssr?: unknown
    headers?: unknown
}

const CACHING_RULES = ["cache", "swr", "isr", "prerender"] as const

export function assertRouteRulesSupportCsp(routeRules: Record<string, RouteRule | undefined>): void {
    for (const [path, rules = {}] of Object.entries(routeRules)) {
        if (/^\/(?:_nuxt|_ipx|api|__[^/]*)(?:\/|$)/.test(path) || /\.[a-z0-9]+$/i.test(path)) {
            continue
        }

        const problems: string[] = CACHING_RULES.filter((key) => rules[key])

        if (rules.ssr === false) {
            problems.push("ssr: false")
        }

        if (/\b(?:public|s-maxage)\b/i.test(cacheControlOf(rules.headers))) {
            problems.push("a public Cache-Control header")
        }

        if (problems.length) {
            throw new Error(`Route rule "${path}" sets ${problems.join(", ")}, which the per-request CSP nonce does not support.`)
        }
    }
}

function cacheControlOf(headers: unknown): string {
    if (!headers || typeof headers !== "object") {
        return ""
    }

    const entry = Object.entries(headers).find(([name]) => name.toLowerCase() === "cache-control")
    return typeof entry?.[1] === "string" ? entry[1] : ""
}
