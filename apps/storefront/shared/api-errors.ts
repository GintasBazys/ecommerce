// Stable codes the storefront's own API routes attach to errors (createError({ data: { code } })), so pages
// react to a code rather than to the wording of a message, which can change.
export const API_ERROR_CODES = {
    emailTaken: "email_taken",
    invalidCredentials: "invalid_credentials",
    passwordSetupRequired: "password_setup_required",
    verificationFailed: "verification_failed"
} as const

export type ApiErrorCode = (typeof API_ERROR_CODES)[keyof typeof API_ERROR_CODES]

const KNOWN_CODES = new Set<string>(Object.values(API_ERROR_CODES))

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null
}

function firstString(...values: unknown[]): string | undefined {
    return values.find((value): value is string => typeof value === "string" && value.length > 0)
}

// The code of a failed $fetch to one of these routes. The error body h3 sends is { statusMessage, data }.
export function getApiErrorCode(error: unknown): ApiErrorCode | null {
    const body = isRecord(error) && isRecord(error.data) ? error.data : {}
    const code = isRecord(body.data) ? body.data.code : undefined
    return typeof code === "string" && KNOWN_CODES.has(code) ? (code as ApiErrorCode) : null
}

// The message a failed $fetch carries from the API (its statusMessage), else the fallback. Never the
// transport text ofetch puts in error.message ("[POST] /api/...: 400").
export function getApiErrorMessage(error: unknown, fallback: string): string {
    if (!isRecord(error)) {
        return fallback
    }

    const body = isRecord(error.data) ? error.data : {}
    return firstString(body.statusMessage, body.message, error.statusMessage) ?? fallback
}
