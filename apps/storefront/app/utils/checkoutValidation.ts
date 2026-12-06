import { getApiErrorMessage } from "~~/shared/api-errors"
import { isValidEmail, MIN_PASSWORD_LENGTH } from "~~/shared/validation"

export const checkoutEmailRules = [
    (value: string) => !!value || "E-mail is required",
    (value: string) => isValidEmail(value) || "E-mail must be valid"
]

// Signing in only needs a password; older accounts may predate the length rule.
export const checkoutPasswordRules = [(value: string) => !!value || "Password is required"]

// Creating an account uses the same minimum as the register page and the register API.
export const checkoutNewPasswordRules = [
    ...checkoutPasswordRules,
    (value: string) => value.length >= MIN_PASSWORD_LENGTH || `Password must be at least ${MIN_PASSWORD_LENGTH} characters`
]

export const checkoutAddressRules = {
    required: (value: unknown): boolean | string => (value !== null && value !== undefined && value !== "") || "This field is required",
    phone: (value: string): boolean | string => /^[+]?[\d\s-]{7,}$/.test(value) || "Enter a valid phone number"
}

export function clearValidationErrors<T extends Record<string, string>>(errors: T): void {
    for (const key of Object.keys(errors) as Array<keyof T>) {
        errors[key] = "" as T[keyof T]
    }
}

export function runValidationRules(value: unknown, rules: Array<(_value: string) => boolean | string>): string {
    const normalizedValue = typeof value === "string" ? value : String(value ?? "")

    for (const rule of rules) {
        const result = rule(normalizedValue)

        if (result !== true) {
            return typeof result === "string" ? result : "Invalid value"
        }
    }

    return ""
}

// The API's message for a failed checkout request; for an error thrown in the app, its own message.
export function getCheckoutErrorMessage(error: unknown, fallbackMessage: string): string {
    return getApiErrorMessage(error, error instanceof Error && !("data" in error) ? error.message : fallbackMessage)
}
