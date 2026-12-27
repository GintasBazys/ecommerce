import { customerError } from "#server/utils/errors"
import { isValidPhone } from "~~/shared/validation"

type AddressPayload = {
    first_name: string
    last_name: string
    address_1: string
    address_2: string
    city: string
    province: string
    postal_code: string
    country_code: string
    phone: string
    company: string
}

type CustomerAddressPayload = AddressPayload & {
    address_name: string
    metadata: Record<string, unknown>
    is_default_shipping: boolean
    is_default_billing: boolean
}

// Not the province: many of the countries sold to have none in their addresses.
const requiredAddressFields = ["first_name", "last_name", "address_1", "city", "postal_code", "country_code", "phone"] as const

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value)
}

function getTrimmedString(body: Record<string, unknown>, field: string): string {
    const value = body[field]
    return typeof value === "string" ? value.trim() : ""
}

// A delivery or billing address, trimmed, with nothing else from the request body.
export function validateAddress(body: unknown): AddressPayload {
    if (!isRecord(body)) {
        throw customerError(400, "api.address.required")
    }

    if (requiredAddressFields.some((field) => !getTrimmedString(body, field))) {
        throw customerError(400, "api.address.incomplete")
    }

    const phone = getTrimmedString(body, "phone")

    if (!isValidPhone(phone)) {
        throw customerError(400, "api.address.phone")
    }

    return {
        first_name: getTrimmedString(body, "first_name"),
        last_name: getTrimmedString(body, "last_name"),
        address_1: getTrimmedString(body, "address_1"),
        address_2: getTrimmedString(body, "address_2"),
        city: getTrimmedString(body, "city"),
        province: getTrimmedString(body, "province"),
        postal_code: getTrimmedString(body, "postal_code"),
        country_code: getTrimmedString(body, "country_code").toLowerCase(),
        phone,
        company: getTrimmedString(body, "company")
    }
}

// An address in the customer's address book.
export function validateCustomerAddressPayload(body: unknown): CustomerAddressPayload {
    const address = validateAddress(body)
    const { metadata, is_default_shipping, is_default_billing, address_name } = body as Record<string, unknown>

    return {
        ...address,
        address_name: typeof address_name === "string" ? address_name.trim() : "",
        metadata: isRecord(metadata) ? metadata : {},
        is_default_shipping: is_default_shipping === true,
        is_default_billing: is_default_billing === true
    }
}
