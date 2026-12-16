import { getApiErrorMessage, type MessageParams } from "~~/shared/api-errors"
import { MIN_PASSWORD_LENGTH } from "~~/shared/validation"

// An error the app throws itself with copy for the shopper (for example, a cart check before a request),
// already in the page's language.
export class CustomerFacingError extends Error {}

// Placeholders any server message may use: the password rules' {min}.
const SHARED_PARAMS = { min: MIN_PASSWORD_LENGTH }

// Shows server messages (keys from i18n/locales/*.json, see shared/api-errors.ts) and the shared form rules'
// message keys in the page's language. It uses the app's global translator, so stores can use it as well as
// components; the language changes only with a full page load.
export function useApiErrorMessage() {
    const { t } = useNuxtApp().$i18n

    function translateMessage(key: string, params?: MessageParams): string {
        return t(key, { ...SHARED_PARAMS, ...params })
    }

    // What to tell the shopper about a failed request: the app's own error copy, the server's message, or
    // `fallback` when neither has anything for the shopper.
    function apiErrorMessage(error: unknown, fallback: string): string {
        if (error instanceof CustomerFacingError) {
            return error.message
        }

        const message = getApiErrorMessage(error)
        return message ? translateMessage(message.key, message.params) : fallback
    }

    return { apiErrorMessage, translateMessage }
}
