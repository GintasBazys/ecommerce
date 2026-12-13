import { API_ERROR_MESSAGES, type ApiErrorCode, type ApiErrorData } from "~~/shared/api-errors"

// A refusal the shopper can act on (a missing field, an expired link). Its copy is marked as customerMessage,
// and the browser shows only marked copy (getApiErrorMessage): an error nobody wrote for the shopper, such
// as h3's "Method Not Allowed" or an invalid JSON body, shows the page's own fallback instead.
export function customerError(statusCode: number, message: string, code?: ApiErrorCode) {
    const data: ApiErrorData = code ? { customerMessage: message, code } : { customerMessage: message }
    return createError({ statusCode, statusMessage: message, data })
}

// A failure the shopper can do nothing about: the reason goes to the server log, the shopper gets generic
// copy (the page shows its own fallback for it).
export function serverFailure(logMessage: string, detail?: unknown, statusCode = 502) {
    if (detail === undefined) {
        console.error(logMessage)
    } else {
        console.error(logMessage, detail)
    }

    return createError({ statusCode, statusMessage: API_ERROR_MESSAGES.generic })
}
