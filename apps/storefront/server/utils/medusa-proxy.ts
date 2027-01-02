import type { H3Event } from "h3"

import { customerError, genericError, serverFailure } from "#server/utils/errors"
import { isSecureRequest } from "#server/utils/request"
import { API_ERROR_MESSAGES, type ApiMessageKey } from "~~/shared/api-errors"
import { isShopLanguage, type ShopLanguage } from "~~/shared/locales"

type ErrorPayload = {
    message?: string
    error?: string
    details?: string
    type?: string
}

type MedusaRequestOptions = Omit<RequestInit, "headers" | "signal"> & {
    headers?: HeadersInit
    // Gives up on Medusa after this long: a 503 when it has not begun to answer. DEFAULT_TIMEOUT_MS when left out.
    timeoutMs?: number
    includePublishableKey?: boolean
    cookie?: string
}

type DependencyFailure = "network" | "timeout"

type ErrorWithCode = {
    statusCode?: number
    statusMessage?: string
    code?: string
    name?: string
    cause?: {
        code?: string
    }
}

// The non-enumerable details this module puts on the errors it creates, for server-side checks only.
type UpstreamDetails = {
    upstreamMessage?: unknown
    dependencyFailure?: unknown
}

// Without a limit, a stalled Medusa would hold every page render and request open for minutes.
const DEFAULT_TIMEOUT_MS = 15_000

// For work Medusa needs longer for: placing an order (which charges the card) and generating an invoice PDF.
export const SLOW_REQUEST_TIMEOUT_MS = 60_000

// Public Medusa content that is the same for every shopper (blog, homepage content): a CDN may keep it briefly.
export const PUBLIC_CONTENT_CACHE_CONTROL = "public, max-age=0, s-maxage=60, stale-while-revalidate=300"

// Matches STOREFRONT_PROXY_SECRET_HEADER in apps/backend/src/lib/storefront-proxy.ts.
export const STOREFRONT_PROXY_SECRET_HEADER = "x-storefront-proxy-secret"

// Medusa returns translated product, category and option text for the locale in this header, and the original
// text where it has no translation.
const MEDUSA_LOCALE_HEADER = "x-medusa-locale"

const NETWORK_ERROR_CODES = new Set(["EAI_AGAIN", "ECONNREFUSED", "ECONNRESET", "ENETUNREACH", "ENOTFOUND"])
const TIMEOUT_ERROR_CODES = new Set(["ETIMEDOUT", "UND_ERR_CONNECT_TIMEOUT", "UND_ERR_HEADERS_TIMEOUT"])

export function getIncomingCookie(event: H3Event) {
    return event.node.req.headers.cookie || ""
}

// The shopper's language as a Medusa locale code ("lt-LT"): the language of the page the request comes from,
// which `$api` (app/plugins/api.ts) sends as `?locale=` with every API request. Only the storefront's own
// languages are accepted, since it is stored on carts and customers and picks their emails' language.
export function getRequestLocale(event: H3Event): ShopLanguage | null {
    const { locale } = getQuery(event)
    return isShopLanguage(locale) ? locale : null
}

// Every request below carries the storefront's proxy secret, so a value put in a path must never lead to another
// route: fetch would resolve "/store/products/../orders/<id>#/reviews" to the order. Refuses any path that a URL
// parser changes ("..", "%2e%2e", a backslash, "#").
function assertUnchangedPath(path: string) {
    const pathname = path.split("?")[0]

    if (new URL(path, "http://medusa.invalid").pathname !== pathname) {
        throw genericError(400)
    }
}

export function getMedusaUrl(event: H3Event, path: string) {
    const runtimeConfig = useRuntimeConfig(event)
    const configuredBaseUrl = runtimeConfig.medusaUrl || runtimeConfig.public.medusaUrl
    const baseUrl = configuredBaseUrl.replace(/\/+$/, "")
    const normalizedPath = path.startsWith("/") ? path : `/${path}`

    if (!baseUrl) {
        throw serverFailure(500, "Medusa URL is not configured")
    }

    assertUnchangedPath(normalizedPath)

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
        headers.set("x-publishable-api-key", runtimeConfig.public.publishableKey)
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

    const locale = getRequestLocale(event)
    if (locale) {
        headers.set(MEDUSA_LOCALE_HEADER, locale)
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

function upstreamDetails(error: unknown): UpstreamDetails {
    return typeof error === "object" && error !== null ? error : {}
}

// Medusa's own text for a failed request (createMedusaError). Never send it to the browser.
export function getUpstreamMessage(error: unknown): string | undefined {
    const { upstreamMessage } = upstreamDetails(error)
    return typeof upstreamMessage === "string" ? upstreamMessage : undefined
}

// Why a request never reached Medusa (toUpstreamError), or undefined when it did or the error is another kind.
export function getDependencyFailure(error: unknown): DependencyFailure | undefined {
    const { dependencyFailure } = upstreamDetails(error)
    return dependencyFailure === "network" || dependencyFailure === "timeout" ? dependencyFailure : undefined
}

// A failure to reach Medusa or a bug in the route. The shopper gets generic copy; the route's own
// description of what failed goes to the server log.
export function toUpstreamError(error: unknown, logMessage: string) {
    if (isHandledError(error)) {
        return error
    }

    const typedError = error as ErrorWithCode
    const code = typedError.cause?.code || typedError.code

    const isTimeout = typedError.name === "TimeoutError" || (code !== undefined && TIMEOUT_ERROR_CODES.has(code))
    if (isTimeout || (code !== undefined && NETWORK_ERROR_CODES.has(code))) {
        const dependencyError = createError({ statusCode: 503, statusMessage: API_ERROR_MESSAGES.unavailable })
        const dependencyFailure: DependencyFailure = isTimeout ? "timeout" : "network"
        Object.defineProperty(dependencyError, "dependencyFailure", {
            value: dependencyFailure,
            enumerable: false
        })
        return dependencyError
    }

    return serverFailure(500, logMessage, error)
}

// Medusa (and its loyalty plugin) refusals a shopper can act on, matched on Medusa's message, with the message
// key of the shopper's copy. Any other refusal gets generic copy, and the page shows its own fallback instead.
const MEDUSA_REFUSALS: ReadonlyArray<readonly [RegExp, ApiMessageKey]> = [
    [/required inventory/i, "api.refusal.insufficientStock"],
    [/already being completed/i, "api.refusal.orderInProgress"],
    // A change of the cart's total cancels its payment at Stripe first. Stripe refuses that while a bank processes the payment.
    [/succeeded and wasn't refunded/i, API_ERROR_MESSAGES.cartAlreadyPaid],
    [/could not delete all payment sessions/i, API_ERROR_MESSAGES.paymentInProgress],
    [/promotion code.*(invalid|not found)/i, "api.refusal.promoInvalid"],
    [/gift card.*has expired/i, "api.refusal.giftCardExpired"],
    [/gift card.*(has no balance|already redeemed)/i, "api.refusal.giftCardEmpty"],
    [/gift card.*already applied/i, "api.refusal.giftCardApplied"],
    [/gift card.*currency does not match/i, "api.refusal.giftCardCurrency"],
    [/gift card(\s*\([^)]*\))? not found$/i, "api.refusal.giftCardNotFound"]
]

function toCustomerMessage(payload: ErrorPayload, upstreamMessage: string): ApiMessageKey | undefined {
    // Medusa's payment error types are payment_authorization_error and payment_requires_more_error.
    if (payload.type?.startsWith("payment_")) {
        return API_ERROR_MESSAGES.paymentDeclined
    }

    return MEDUSA_REFUSALS.find(([pattern]) => pattern.test(upstreamMessage))?.[1]
}

// An H3 error for a failed Medusa request: a known refusal becomes customer copy; anything else is logged and
// gets generic copy, so the page shows its own fallback. Medusa's own text stays on the error as the non-enumerable
// upstreamMessage, for server-side checks only.
export function createMedusaError(status: number, payload: ErrorPayload) {
    const upstreamMessage = payload.message || payload.error || payload.details || String(status)
    const customerMessage = toCustomerMessage(payload, upstreamMessage)

    if (!customerMessage) {
        console.error("Medusa request failed", { status, type: payload.type, upstreamMessage })
    }

    const error = customerMessage
        // Medusa reports some refusals as server errors, such as a payment it cannot cancel.
        ? customerError(status >= 500 ? 409 : status, customerMessage)
        : genericError(status >= 500 ? 502 : status)

    Object.defineProperty(error, "upstreamMessage", {
        value: upstreamMessage,
        enumerable: false
    })
    return error
}

export async function assertMedusaResponse(response: Response) {
    if (response.ok) {
        return response
    }

    throw createMedusaError(response.status, (await safeJson<ErrorPayload>(response)) ?? {})
}

export async function fetchMedusaResponse(event: H3Event, path: string, options: MedusaRequestOptions = {}) {
    try {
        return await fetch(getMedusaUrl(event, path), {
            ...options,
            headers: createMedusaHeaders(event, options),
            signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS)
        })
    } catch (error: unknown) {
        throw toUpstreamError(error, `Failed to reach Medusa at ${path}`)
    }
}

export async function fetchMedusaJson<T>(event: H3Event, path: string, options: MedusaRequestOptions = {}) {
    const response = await fetchMedusaResponse(event, path, options)
    await assertMedusaResponse(response)

    const payload = await safeJson<T>(response)
    if (payload === null) {
        throw serverFailure(502, `Medusa returned an unreadable response for ${path}`)
    }

    return payload
}
