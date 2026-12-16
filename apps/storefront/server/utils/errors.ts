import { API_ERROR_MESSAGES, type ApiErrorCode, type ApiErrorData, type ApiMessageKey, type MessageParams } from "~~/shared/api-errors"

// A refusal the shopper can act on (a missing field, an expired link). `message` is a key under "api." in
// i18n/locales/*.json, filled with `params`; the browser shows it in the page's language. It is marked as
// customerMessage, and the browser shows only marked copy (getApiErrorMessage): an error nobody wrote for the
// shopper, such as h3's "Method Not Allowed" or an invalid JSON body, shows the page's own fallback instead.
export function customerError(statusCode: number, message: ApiMessageKey, options: { code?: ApiErrorCode; params?: MessageParams } = {}) {
    const data: ApiErrorData = { customerMessage: message, ...options }
    return createError({ statusCode, statusMessage: message, data })
}

// An error with nothing for the shopper (for example, a malformed request from the storefront's own code):
// generic, unmarked copy, so the page shows its own fallback.
export function genericError(statusCode: number) {
    return createError({ statusCode, statusMessage: API_ERROR_MESSAGES.generic })
}

// A failure the shopper can do nothing about: the reason goes to the server log, the shopper gets generic copy.
export function serverFailure(statusCode: number, logMessage: string, detail?: unknown) {
    if (detail === undefined) {
        console.error(logMessage)
    } else {
        console.error(logMessage, detail)
    }

    return genericError(statusCode)
}
