import type { H3Event } from "h3"

import { getRequestLocale } from "#server/utils/medusa-proxy"

// How long this server keeps public Medusa data before asking again, in seconds.
export const PUBLIC_DATA_MAX_AGE = 60

// Public, read-only Medusa data that every shopper sees the same in one language (navigation, announcement bar,
// homepage content, regions, best-sellers) is kept in Nitro's cache, so rendering a page does not call Medusa
// for it every time. A stale entry is served while a fresh one loads in the background, and a failed load is
// never cached. Only data is cached, never page HTML: the per-request CSP nonce rules that out (modules/csp.ts).
//
// The cache key is the request's language plus `keyOf`'s parts. `fn` must not depend on anything else in the
// request: fetch with `cookie: ""` so no shopper's session reaches Medusa. Entries live in this process's
// bounded LRU store (nitro.storage.cache in nuxt.config.ts).
export function definePublicCachedFunction<T, Args extends unknown[] = []>(
    name: string,
    fn: (event: H3Event, ...args: Args) => Promise<T>,
    options: {
        keyOf?: (event: H3Event, ...args: Args) => Array<string | number>
        shouldBypassCache?: (event: H3Event, ...args: Args) => boolean
    } = {}
): (event: H3Event, ...args: Args) => Promise<T> {
    return defineCachedFunction(fn, {
        name,
        group: "medusa",
        maxAge: PUBLIC_DATA_MAX_AGE,
        swr: true,
        getKey: (event: H3Event, ...args: Args) =>
            [getRequestLocale(event) ?? "default", ...(options.keyOf?.(event, ...args) ?? [])]
                .map((part) => encodeURIComponent(String(part)))
                .join(":"),
        shouldBypassCache: options.shouldBypassCache
    })
}
