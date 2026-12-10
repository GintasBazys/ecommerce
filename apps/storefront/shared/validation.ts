// Shared form rules for the account, contact and checkout forms, and the account API routes.
export const MIN_PASSWORD_LENGTH = 8

// Shown under new-password fields; getPasswordError enforces the same rules.
export const PASSWORD_REQUIREMENTS_HINT = `At least ${MIN_PASSWORD_LENGTH} characters, with an uppercase letter, a lowercase letter and a special character.`

// Tells password generators (Safari's "Use Strong Password", 1Password) what a valid password needs.
export const PASSWORD_RULES_ATTRIBUTE = `minlength: ${MIN_PASSWORD_LENGTH}; required: lower; required: upper; required: special;`

// The first rule a new password breaks, or "" when it meets them all. Sign-in does not use this:
// accounts created before these rules may have weaker passwords.
export function getPasswordError(password: string): string {
    if (!password) {
        return "Password is required"
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
        return `Password must be at least ${MIN_PASSWORD_LENGTH} characters`
    }
    if (!/\p{Lu}/u.test(password)) {
        return "Password must include an uppercase letter"
    }
    if (!/\p{Ll}/u.test(password)) {
        return "Password must include a lowercase letter"
    }
    // Anything other than a letter, digit or whitespace counts as special (!, -, €, …).
    if (!/[^\p{L}\p{N}\s]/u.test(password)) {
        return "Password must include a special character"
    }
    return ""
}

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
