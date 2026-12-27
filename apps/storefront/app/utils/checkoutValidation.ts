import type { AddressErrors } from "~/types/checkout"
import type { RequiredAddressField } from "~~/shared/validation"

import { getPasswordError, isValidEmail, isValidPhone, REQUIRED_ADDRESS_FIELDS, toTrimmedString } from "~~/shared/validation"

// Each rule returns true, or the message key of what is wrong (runValidationRules shows it translated).
export const checkoutEmailRules = [
    (value: string) => !!value || "validation.emailRequired",
    (value: string) => isValidEmail(value) || "validation.emailInvalid"
]

// Signing in only needs a password; older accounts may predate the length rule.
export const checkoutPasswordRules = [(value: string) => !!value || "api.password.required"]

// Creating an account uses the same rules as the register page and the register API.
export const checkoutNewPasswordRules = [(value: string) => getPasswordError(value) || true]

export const checkoutAddressRules = {
    required: (value: unknown): boolean | string => Boolean(toTrimmedString(value)) || "validation.required",
    phone: (value: string): boolean | string => isValidPhone(value.trim()) || "api.address.phone"
}

export function clearValidationErrors<T extends Record<string, string>>(errors: T): void {
    for (const key of Object.keys(errors) as Array<keyof T>) {
        errors[key] = "" as T[keyof T]
    }
}

// The first broken rule's message, through `translate` (a message key to text), or "" when every rule passes.
export function runValidationRules(value: unknown, rules: Array<(_value: string) => boolean | string>, translate: (key: string) => string): string {
    const normalizedValue = typeof value === "string" ? value : String(value ?? "")

    for (const rule of rules) {
        const result = rule(normalizedValue)

        if (result !== true) {
            return translate(typeof result === "string" ? result : "validation.invalid")
        }
    }

    return ""
}

export function createAddressErrors(): AddressErrors {
    return { first_name: "", last_name: "", address_1: "", city: "", postal_code: "", country_code: "", phone: "" }
}

// The address has everything an order needs, as the server checks it.
export function hasCompleteAddress(address: Partial<Record<RequiredAddressField, unknown>> | null | undefined): boolean {
    return REQUIRED_ADDRESS_FIELDS.every((field) => toTrimmedString(address?.[field]))
}

// Fills `errors` for the address forms at checkout and in the address book. True when there are none.
export function validateAddressFields(address: Partial<Record<RequiredAddressField, unknown>>, errors: AddressErrors, translate: (key: string) => string): boolean {
    for (const field of REQUIRED_ADDRESS_FIELDS) {
        errors[field] = runValidationRules(address[field], [checkoutAddressRules.required], translate)
    }

    errors.phone ||= runValidationRules(address.phone, [checkoutAddressRules.phone], translate)

    return !Object.values(errors).some(Boolean)
}
