import type { H3Event } from "h3"

import { getRequestLocale } from "#server/utils/medusa-proxy"

const MAX_STALE_MS = 5 * 60 * 1000

// Public, read-only Medusa data that every shopper sees the same in one language (navigation, announcement bar,
// homepage content, regions, best-sellers) is kept in Nitro's cache for a minute, so rendering a page does not
// call Medusa for it every time. An entry up to MAX_STALE_MS old is served while a fresh one loads in the background;
// an older one is not used, and the request waits for fresh data. A failed load is never cached. Only data is cached,
// never page HTML: the per-request CSP nonce rules that out (modules/csp.ts).
//
// The cache key is the request's language plus `keyOf`'s parts, which must be validated values. `fn` must not
// depend on anything else in the request: fetch with `cookie: ""` so no shopper's session reaches Medusa, and
// call the uncached function directly when the answer would depend on the shopper. Entries live in this
// process's bounded LRU store (nitro.storage.cache in nuxt.config.ts).
//
// A function that takes arguments must say how they key the cache: without `keyOf`, every argument would share
// one entry.
export function definePublicCachedFunction<T>(name: string, fn: (event: H3Event) => Promise<T>): (event: H3Event) => Promise<T>
export function definePublicCachedFunction<T, Args extends [unknown, ...unknown[]]>(
    name: string,
    fn: (event: H3Event, ...args: Args) => Promise<T>,
    options: { keyOf: (event: H3Event, ...args: Args) => Array<string | number> }
): (event: H3Event, ...args: Args) => Promise<T>
export function definePublicCachedFunction<T, Args extends unknown[]>(
    name: string,
    fn: (event: H3Event, ...args: Args) => Promise<T>,
    { keyOf }: { keyOf?: (event: H3Event, ...args: Args) => Array<string | number> } = {}
): (event: H3Event, ...args: Args) => Promise<T> {
    return defineCachedFunction(fn, {
        name,
        group: "medusa",
        maxAge: 60,
        swr: true,
        // Nitro alone would serve an entry of any age to the first visitor after a quiet period.
        validate: (entry: { value?: T; mtime?: number }, ..._args: unknown[]) => entry.value !== undefined && Date.now() - (entry.mtime ?? 0) <= MAX_STALE_MS,
        getKey: (event: H3Event, ...args: Args) =>
            [getRequestLocale(event) ?? "default", ...(keyOf?.(event, ...args) ?? [])].map((part) => encodeURIComponent(String(part))).join(":")
    })
}
