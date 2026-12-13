import { API_ERROR_MESSAGES } from "~~/shared/api-errors"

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
