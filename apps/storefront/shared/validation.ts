import type { ApiMessageKey } from "~~/shared/api-errors"

// Shared form rules for the account, contact and checkout forms, and the account API routes.
export const MIN_PASSWORD_LENGTH = 8

// Message key shown under new-password fields ({min} is MIN_PASSWORD_LENGTH); getPasswordError enforces the same rules.
export const PASSWORD_REQUIREMENTS_HINT = "api.password.requirements"

// Tells password generators (Safari's "Use Strong Password", 1Password) what a valid password needs.
export const PASSWORD_RULES_ATTRIBUTE = `minlength: ${MIN_PASSWORD_LENGTH}; required: lower; required: upper; required: special;`

// The message key for the first rule a new password breaks ({min} is MIN_PASSWORD_LENGTH), or "" when it meets
// them all. Sign-in does not use this: accounts created before these rules may have weaker passwords.
export function getPasswordError(password: string): ApiMessageKey | "" {
    if (!password) {
        return "api.password.required"
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
        return "api.password.tooShort"
    }
    if (!/\p{Lu}/u.test(password)) {
        return "api.password.uppercase"
    }
    if (!/\p{Ll}/u.test(password)) {
        return "api.password.lowercase"
    }
    // Anything other than a letter, digit or whitespace counts as special (!, -, €, …).
    if (!/[^\p{L}\p{N}\s]/u.test(password)) {
        return "api.password.special"
    }
    return ""
}

// A practical shape check (something@domain.tld); the backend remains the authority.
export function isValidEmail(value: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

// Digits, spaces and dashes with an optional leading +, for customer and delivery addresses.
export function isValidPhone(value: string): boolean {
    return /^[+]?\d[\d\s-]{6,}$/.test(value)
}

// What a customer or delivery address needs, in the form and on the server. Not the province: many of the countries
// sold to have none in their addresses.
export const REQUIRED_ADDRESS_FIELDS = ["first_name", "last_name", "address_1", "city", "postal_code", "country_code", "phone"] as const

export type RequiredAddressField = (typeof REQUIRED_ADDRESS_FIELDS)[number]

export function isRequiredAddressField(field: string): field is RequiredAddressField {
    return (REQUIRED_ADDRESS_FIELDS as readonly string[]).includes(field)
}

// Passwords are compared exactly as typed, so they are never trimmed.
export function toPassword(value: unknown): string {
    return typeof value === "string" ? value : ""
}

// Text fields (names, emails, tokens) are compared without surrounding whitespace.
export function toTrimmedString(value: unknown): string {
    return typeof value === "string" ? value.trim() : ""
}
