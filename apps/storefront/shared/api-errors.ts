// Stable codes the storefront's own API routes attach to errors (createError({ data: { code } })), so pages
// react to a code rather than to the wording of a message, which can change.
export const API_ERROR_CODES = {
    emailTaken: "email_taken",
    invalidCredentials: "invalid_credentials",
    passwordSetupRequired: "password_setup_required",
    verificationFailed: "verification_failed"
} as const

export type ApiErrorCode = (typeof API_ERROR_CODES)[keyof typeof API_ERROR_CODES]

// Customer-facing copy shared by several routes, or by the server and the browser.
// `generic` means "nothing specific to say": the browser shows its caller's own fallback instead.
export const API_ERROR_MESSAGES = {
    cartNotFound: "We couldn't find your cart. Please refresh the page and try again.",
    generic: "Something went wrong. Please try again.",
    invalidRequest: "We couldn't complete that request. Please check your details and try again.",
    offline: "We couldn't reach the store. Check your internet connection and try again.",
    signInRequired: "Please sign in to continue.",
    unavailable: "We're having trouble connecting right now. Please try again in a moment."
} as const

// An error the app throws itself with copy meant for the shopper (for example, a cart check before a request).
export class CustomerFacingError extends Error {}

const KNOWN_CODES = new Set<string>(Object.values(API_ERROR_CODES))

type FetchErrorShape = {
    name?: unknown
    status?: unknown
    statusCode?: unknown
    statusMessage?: unknown
    response?: { status?: unknown }
    data?: { statusMessage?: unknown; data?: { code?: unknown } }
}

function asFetchError(error: unknown): FetchErrorShape {
    return typeof error === "object" && error !== null ? error : {}
}

// The HTTP status of a failed $fetch, or null when no response arrived (offline, DNS, aborted).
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

// What to tell the shopper about a failed request:
// - an error the app threw for the shopper: its own message;
// - no response: a connection message;
// - 503: the "trouble connecting" message;
// - any other 5xx: the caller's fallback, which says what failed;
// - 4xx: the route's message, which is always customer copy, unless it is the generic one.
// Never the transport text ofetch puts in error.message ("[POST] /api/...: 400").
export function getApiErrorMessage(error: unknown, fallback: string): string {
    if (error instanceof CustomerFacingError) {
        return error.message
    }

    const fetchError = asFetchError(error)
    const status = getApiErrorStatus(error)

    if (status === null) {
        // Any thrown value other than a failed $fetch is a bug, not the shopper's connection.
        return fetchError.name === "FetchError" ? API_ERROR_MESSAGES.offline : fallback
    }

    if (status === 503) {
        return API_ERROR_MESSAGES.unavailable
    }

    const message = fetchError.data?.statusMessage ?? fetchError.statusMessage
    const isSpecific = status < 500 && typeof message === "string" && message.trim() !== "" && message !== API_ERROR_MESSAGES.generic
    return isSpecific ? message : fallback
}
