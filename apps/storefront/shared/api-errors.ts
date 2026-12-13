// Stable codes the storefront's own API routes attach to errors (createError({ data: { code } })), so pages
// react to a code rather than to the wording of a message, which can change.
export const API_ERROR_CODES = {
    emailTaken: "email_taken",
    giftCardInvalid: "gift_card_invalid",
    invalidCredentials: "invalid_credentials",
    outOfStock: "out_of_stock",
    passwordSetupRequired: "password_setup_required",
    paymentFailed: "payment_failed",
    promotionInvalid: "promotion_invalid",
    verificationFailed: "verification_failed"
} as const

export type ApiErrorCode = (typeof API_ERROR_CODES)[keyof typeof API_ERROR_CODES]

// Customer-facing copy for failures that are not specific to one form. The server sends these as
// statusMessage, and the browser falls back to them, so both sides speak the same way.
export const API_ERROR_MESSAGES = {
    generic: "Something went wrong. Please try again.",
    invalidRequest: "We couldn't complete that request. Please check your details and try again.",
    offline: "We couldn't reach the store. Check your internet connection and try again.",
    unavailable: "We're having trouble connecting right now. Please try again in a moment."
} as const

const KNOWN_CODES = new Set<string>(Object.values(API_ERROR_CODES))

// Messages that say nothing about what failed: the generic copy above, and the defaults Nitro, h3 or a proxy send
// for errors a route did not describe. For these the caller's own fallback is clearer.
const UNSPECIFIC_MESSAGES = new Set<string>([API_ERROR_MESSAGES.generic, "Server Error", "Internal Server Error", "Bad Request", "Not Found", "Bad Gateway", "Service Unavailable", "Gateway Timeout"])

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null
}

// The HTTP status of a failed $fetch, or null when no response arrived (offline, DNS, aborted).
export function getApiErrorStatus(error: unknown): number | null {
    if (!isRecord(error)) {
        return null
    }

    const response = isRecord(error.response) ? error.response : {}
    const status = error.statusCode ?? error.status ?? response.status
    return typeof status === "number" && status > 0 ? status : null
}

// The code of a failed $fetch to one of these routes. The error body h3 sends is { statusMessage, data }.
export function getApiErrorCode(error: unknown): ApiErrorCode | null {
    const body = isRecord(error) && isRecord(error.data) ? error.data : {}
    const code = isRecord(body.data) ? body.data.code : undefined
    return typeof code === "string" && KNOWN_CODES.has(code) ? (code as ApiErrorCode) : null
}

// What to tell the shopper about a failed $fetch to the storefront's API:
// - no response: a connection message (other thrown values: the fallback);
// - otherwise the route's own message, which is always customer copy, unless it is unspecific
//   ("Something went wrong", a framework default): then the caller's fallback, which says what failed.
// Never the transport text ofetch puts in error.message ("[POST] /api/...: 400").
export function getApiErrorMessage(error: unknown, fallback: string): string {
    const status = getApiErrorStatus(error)

    if (status === null) {
        // A $fetch that got no response at all; any other thrown value is a bug, not the shopper's connection.
        return isRecord(error) && error.name === "FetchError" ? API_ERROR_MESSAGES.offline : fallback
    }

    const errorRecord = isRecord(error) ? error : {}
    const body = isRecord(errorRecord.data) ? errorRecord.data : {}
    const message = body.statusMessage ?? body.message ?? errorRecord.statusMessage
    const isSpecific = typeof message === "string" && message.trim() !== "" && !UNSPECIFIC_MESSAGES.has(message)
    return isSpecific ? message : fallback
}
