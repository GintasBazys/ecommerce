import type { H3Event } from "h3"

import { isSecureRequest } from "#server/utils/request"
import { API_ERROR_CODES, API_ERROR_MESSAGES, type ApiErrorCode } from "~~/shared/api-errors"

type ErrorPayload = {
    message?: string
    error?: string
    details?: string
    code?: string
    type?: string
}

type MedusaRequestOptions = Omit<RequestInit, "headers"> & {
    headers?: HeadersInit
    includePublishableKey?: boolean
    cookie?: string
}

type ErrorWithCode = {
    statusCode?: number
    statusMessage?: string
    code?: string
    name?: string
    dependencyFailure?: "network" | "timeout"
    cause?: {
        code?: string
    }
}

// Public Medusa content that is the same for every shopper (blog, homepage content): a CDN may keep it briefly.
export const PUBLIC_CONTENT_CACHE_CONTROL = "public, max-age=0, s-maxage=60, stale-while-revalidate=300"

// Matches STOREFRONT_PROXY_SECRET_HEADER in apps/backend/src/lib/storefront-proxy.ts.
export const STOREFRONT_PROXY_SECRET_HEADER = "x-storefront-proxy-secret"

const NETWORK_ERROR_CODES = new Set(["EAI_AGAIN", "ECONNREFUSED", "ECONNRESET", "ENETUNREACH", "ENOTFOUND"])
const TIMEOUT_ERROR_CODES = new Set(["ETIMEDOUT", "UND_ERR_CONNECT_TIMEOUT", "UND_ERR_HEADERS_TIMEOUT"])

export function getIncomingCookie(event: H3Event) {
    return event.node.req.headers.cookie || ""
}

export function getMedusaUrl(event: H3Event, path: string) {
    const runtimeConfig = useRuntimeConfig(event)
    const configuredBaseUrl = String(runtimeConfig.medusaUrl || runtimeConfig.public.MEDUSA_URL || "")
    const baseUrl = configuredBaseUrl.replace(/\/+$/, "")
    const normalizedPath = path.startsWith("/") ? path : `/${path}`

    if (!baseUrl) {
        console.error("Medusa URL is not configured")
        throw createError({ statusCode: 500, statusMessage: API_ERROR_MESSAGES.generic })
    }

    if (baseUrl.endsWith("/store") && normalizedPath.startsWith("/store/")) {
        return `${baseUrl}${normalizedPath.slice("/store".length)}`
    }

    return `${baseUrl}${normalizedPath}`
}

export function createMedusaHeaders(event: H3Event, options: MedusaRequestOptions = {}) {
    const runtimeConfig = useRuntimeConfig(event)
    const headers = new Headers(options.headers)

    if (!headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json")
    }

    if (options.includePublishableKey !== false && !headers.has("x-publishable-api-key")) {
        headers.set("x-publishable-api-key", runtimeConfig.public.PUBLISHABLE_KEY)
    }

    // Proves to Medusa that the request comes from this server, which has already run its own checks
    // (Turnstile, order ownership). Medusa refuses its storefront-only routes without it.
    if (runtimeConfig.storefrontProxySecret) {
        headers.set(STOREFRONT_PROXY_SECRET_HEADER, runtimeConfig.storefrontProxySecret)
    }

    // Medusa only sets its Secure session cookie on HTTPS requests, and in production this server
    // reaches it over the internal network on plain HTTP. Tell it the shopper's connection was HTTPS.
    if (isSecureRequest(event)) {
        headers.set("x-forwarded-proto", "https")
    }

    const cookieHeader = options.cookie ?? getIncomingCookie(event)
    if (cookieHeader && !headers.has("cookie")) {
        headers.set("cookie", cookieHeader)
    }

    return headers
}

export function getSetCookieHeaders(res: Response): string[] {
    const headers = res.headers

    if (typeof headers.getSetCookie === "function") {
        const setCookieHeaders = headers.getSetCookie() as string[]
        if (setCookieHeaders?.length) {
            return setCookieHeaders
        }
    }

    const single = res.headers.get("set-cookie")
    return single ? [single] : []
}

export function mergeCookieHeader(existing: string, setCookies: string[]) {
    const cookieJar = new Map<string, string>()

    existing
        .split(";")
        .map((segment) => segment.trim())
        .filter(Boolean)
        .forEach((pair) => {
            const separatorIndex = pair.indexOf("=")
            if (separatorIndex > 0) {
                cookieJar.set(pair.slice(0, separatorIndex), pair.slice(separatorIndex + 1))
            }
        })

    for (const setCookieHeader of setCookies) {
        const cookiePair = setCookieHeader.split(";")[0]
        const separatorIndex = cookiePair?.indexOf("=")
        if (separatorIndex && cookiePair && separatorIndex > 0) {
            cookieJar.set(cookiePair.slice(0, separatorIndex), cookiePair.slice(separatorIndex + 1))
        }
    }

    return [...cookieJar.entries()].map(([key, value]) => `${key}=${value}`).join("; ")
}

export function forwardSetCookies(event: H3Event, setCookies: string[]) {
    for (const setCookieHeader of setCookies) {
        appendHeader(event, "set-cookie", setCookieHeader)
    }
}

export async function safeJson<T>(res: Response): Promise<T | null> {
    try {
        return await res.json()
    } catch {
        return null
    }
}

function isHandledError(error: unknown): error is ErrorWithCode {
    return typeof error === "object" && error !== null && ("statusCode" in error || "statusMessage" in error)
}

// A failure to reach Medusa or a bug in the route. The shopper gets generic copy; the route's own
// description (fallbackMessage) goes to the server log.
export function toUpstreamError(error: unknown, fallbackMessage: string) {
    if (isHandledError(error)) {
        return error
    }

    const typedError = error as ErrorWithCode
    const code = typedError.cause?.code || typedError.code

    const isTimeout = typedError.name === "AbortError" || (code !== undefined && TIMEOUT_ERROR_CODES.has(code))
    if (isTimeout || (code !== undefined && NETWORK_ERROR_CODES.has(code))) {
        const dependencyError = createError({ statusCode: 503, statusMessage: API_ERROR_MESSAGES.unavailable }) as ErrorWithCode
        Object.defineProperty(dependencyError, "dependencyFailure", {
            value: isTimeout ? "timeout" : "network",
            enumerable: false
        })
        return dependencyError
    }

    console.error(fallbackMessage, error)
    return createError({ statusCode: 500, statusMessage: API_ERROR_MESSAGES.generic })
}

type KnownMedusaError = {
    code: ApiErrorCode
    message: string
    matches: (payload: ErrorPayload, upstreamMessage: string) => boolean
}

// Medusa (and its loyalty plugin) refusals a shopper can act on, worded for the shopper. Anything not
// listed here gets the route's own fallback copy, so Medusa's internal wording never reaches the page.
const KNOWN_MEDUSA_ERRORS: KnownMedusaError[] = [
    {
        code: API_ERROR_CODES.outOfStock,
        message: "Sorry, we don't have enough of this item in stock. Try a smaller quantity.",
        matches: (payload, message) => payload.code === "insufficient_inventory" || /required inventory/i.test(message)
    },
    {
        code: API_ERROR_CODES.paymentFailed,
        message: "Your payment wasn't approved. Please check your payment details or try another method.",
        matches: (payload) => typeof payload.type === "string" && payload.type.startsWith("payment_")
    },
    {
        code: API_ERROR_CODES.promotionInvalid,
        message: "This promo code isn't valid. Check the code and try again.",
        matches: (_payload, message) => /promotion code.*(invalid|not found)/i.test(message)
    },
    {
        code: API_ERROR_CODES.giftCardInvalid,
        message: "This gift card has expired.",
        matches: (_payload, message) => /gift card.*has expired/i.test(message)
    },
    {
        code: API_ERROR_CODES.giftCardInvalid,
        message: "This gift card has no balance left.",
        matches: (_payload, message) => /gift card.*(has no balance|already redeemed)/i.test(message)
    },
    {
        code: API_ERROR_CODES.giftCardInvalid,
        message: "This gift card is already applied to your cart.",
        matches: (_payload, message) => /gift card.*already applied/i.test(message)
    },
    {
        code: API_ERROR_CODES.giftCardInvalid,
        message: "This gift card can't be used with your cart's currency.",
        matches: (_payload, message) => /gift card.*currency does not match/i.test(message)
    },
    {
        code: API_ERROR_CODES.giftCardInvalid,
        message: "We couldn't find a gift card with that code. Check the code and try again.",
        matches: (_payload, message) => /gift card(\s*\([^)]*\))? not found$/i.test(message)
    }
]

function findKnownMedusaError(payload: ErrorPayload | null, upstreamMessage: string): KnownMedusaError | undefined {
    return KNOWN_MEDUSA_ERRORS.find((known) => known.matches(payload ?? {}, upstreamMessage))
}

// An H3 error with customer copy for a Medusa refusal: a known refusal's own message and code, else
// fallbackMessage (which must be customer copy). Medusa's text stays on the error as the non-enumerable
// upstreamMessage, for server-side checks only.
export function createMedusaError(status: number, payload: ErrorPayload | null, fallbackMessage: string) {
    const upstreamMessage = payload?.message || payload?.error || payload?.details || String(status)
    const known = status < 500 ? findKnownMedusaError(payload, upstreamMessage) : undefined
    const error = createError({
        statusCode: status >= 500 ? 502 : status,
        statusMessage: known?.message ?? fallbackMessage,
        ...(known ? { data: { code: known.code } } : {})
    })

    Object.defineProperty(error, "upstreamMessage", {
        value: upstreamMessage,
        enumerable: false
    })
    return error
}

export async function assertMedusaResponse(response: Response, fallbackMessage: string) {
    if (response.ok) {
        return response
    }

    const payload = await safeJson<ErrorPayload>(response)
    throw createMedusaError(response.status, payload ?? { message: `${response.status} ${response.statusText}` }, fallbackMessage)
}

export async function fetchMedusaResponse(event: H3Event, path: string, options: MedusaRequestOptions = {}) {
    try {
        return await fetch(getMedusaUrl(event, path), {
            ...options,
            headers: createMedusaHeaders(event, options)
        })
    } catch (error: unknown) {
        throw toUpstreamError(error, `Failed to reach Medusa at ${path}`)
    }
}

export async function fetchMedusaJson<T>(event: H3Event, path: string, options: MedusaRequestOptions = {}, fallbackMessage: string = API_ERROR_MESSAGES.invalidRequest) {
    const response = await fetchMedusaResponse(event, path, options)
    await assertMedusaResponse(response, fallbackMessage)

    const payload = await safeJson<T>(response)
    if (payload === null) {
        console.error(`Medusa returned an unreadable response for ${path}`)
        throw createError({ statusCode: 502, statusMessage: API_ERROR_MESSAGES.unavailable })
    }

    return payload
}
