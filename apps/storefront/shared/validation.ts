// Shared form rules for the account, contact and checkout forms, and the account API routes.
export const MIN_PASSWORD_LENGTH = 6

// A practical shape check (something@domain.tld); the backend remains the authority.
export function isValidEmail(value: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

// Passwords are compared exactly as typed, so they are never trimmed.
export function toPassword(value: unknown): string {
    return typeof value === "string" ? value : ""
}

// Text fields (names, emails, tokens) are compared without surrounding whitespace.
export function toTrimmedString(value: unknown): string {
    return typeof value === "string" ? value.trim() : ""
}
