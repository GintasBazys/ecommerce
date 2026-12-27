// Stable codes the storefront's own API routes attach to errors (customerError(status, message, code)), so pages
// react to a code rather than to the wording of a message, which can change.
export const API_ERROR_CODES = {
    emailTaken: "email_taken",
    invalidCredentials: "invalid_credentials",
    passwordSetupRequired: "password_setup_required",
    verificationFailed: "verification_failed"
} as const

export type ApiErrorCode = (typeof API_ERROR_CODES)[keyof typeof API_ERROR_CODES]

// A message key the server sends for the shopper: always under "api." in i18n/locales/*.json.
export type ApiMessageKey = `api.${string}`

// Values for a message's placeholders, e.g. { title: "Yoga Pants" } for "Choose a reason for returning {title}".
export type MessageParams = Record<string, string | number>

// The `data` the storefront's API routes attach to an error (server/utils/errors.ts customerError). Only
// customerMessage is shown to the shopper; errors without it (framework errors, server failures) are not.
// The server never words copy itself: customerMessage is a message key from i18n/locales/*.json, under "api.",
// and the browser shows it in the page's language (app/composables/shared/useApiErrorMessage.ts).
export type ApiErrorData = {
    customerMessage?: ApiMessageKey
    params?: MessageParams
    code?: ApiErrorCode
}

// Message keys the server and the browser share, plus the browser's own connection copy.
// `generic` is what a route sends when it has nothing for the shopper: it is never marked as customer copy,
// so the browser shows its caller's own fallback instead.
export const API_ERROR_MESSAGES = {
    cartAlreadyPaid: "api.refusal.cartAlreadyPaid",
    generic: "api.generic",
    offline: "api.offline",
    paymentDeclined: "api.paymentDeclined",
    paymentInProgress: "api.refusal.paymentInProgress",
    signInRequired: "api.signInRequired",
    unavailable: "api.unavailable"
} as const

// A message for the shopper: a key from i18n/locales/*.json and the values for its placeholders.
export type ApiMessage = {
    key: ApiMessageKey
    params?: MessageParams
}

const KNOWN_CODES = new Set<string>(Object.values(API_ERROR_CODES))

type FetchErrorShape = {
    name?: unknown
    status?: unknown
    statusCode?: unknown
    response?: { status?: unknown }
    data?: { data?: { customerMessage?: unknown; params?: unknown; code?: unknown } }
}

function asFetchError(error: unknown): FetchErrorShape {
    return typeof error === "object" && error !== null ? error : {}
}

// The HTTP status of a failed $fetch (or, on the server, of an H3 error), or null when no response arrived
// (offline, DNS, aborted).
export function getApiErrorStatus(error: unknown): number | null {
    const { statusCode, status, response } = asFetchError(error)
    const value = statusCode ?? status ?? response?.status
    return typeof value === "number" && value > 0 ? value : null
}

// The code of a failed $fetch to one of these routes. The error body h3 sends is { statusMessage, data }.
export function getApiErrorCode(error: unknown): ApiErrorCode | null {
    const code = asFetchError(error).data?.data?.code
    return typeof code === "string" && KNOWN_CODES.has(code) ? (code as ApiErrorCode) : null
}

// What to tell the shopper about a failed request, as a message key, or null for the caller's own fallback:
// - no response: the connection message;
// - 503: the "trouble connecting" message;
// - a route's refusal marked as customer copy (customerError): that message;
// - anything else (a server failure, a framework error such as "Method Not Allowed"): null.
// Never the transport text ofetch puts in error.message ("[POST] /api/...: 400").
export function getApiErrorMessage(error: unknown): ApiMessage | null {
    const status = getApiErrorStatus(error)

    if (status === null) {
        // Any thrown value other than a failed $fetch is a bug, not the shopper's connection.
        return asFetchError(error).name === "FetchError" ? { key: API_ERROR_MESSAGES.offline } : null
    }

    if (status === 503) {
        return { key: API_ERROR_MESSAGES.unavailable }
    }

    const { customerMessage, params } = asFetchError(error).data?.data ?? {}
    if (!isApiMessageKey(customerMessage)) {
        return null
    }

    return isMessageParams(params) ? { key: customerMessage, params } : { key: customerMessage }
}

function isApiMessageKey(value: unknown): value is ApiMessageKey {
    return typeof value === "string" && value.startsWith("api.")
}

function isMessageParams(value: unknown): value is MessageParams {
    return (
        typeof value === "object" &&
        value !== null &&
        Object.values(value).every((entry) => typeof entry === "string" || typeof entry === "number")
    )
}
