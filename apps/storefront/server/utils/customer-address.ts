import { customerError } from "#server/utils/errors"
import { isValidPhone, REQUIRED_ADDRESS_FIELDS, toTrimmedString } from "~~/shared/validation"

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

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value)
}

function requireAddressRecord(body: unknown): Record<string, unknown> {
    if (!isRecord(body)) {
        throw customerError(400, "api.address.required")
    }

    return body
}

// A delivery or billing address, trimmed, with nothing else from the request body.
export function validateAddress(input: unknown): AddressPayload {
    const body = requireAddressRecord(input)

    if (REQUIRED_ADDRESS_FIELDS.some((field) => !toTrimmedString(body[field]))) {
        throw customerError(400, "api.address.incomplete")
    }

    const phone = toTrimmedString(body.phone)

    if (!isValidPhone(phone)) {
        throw customerError(400, "api.address.phone")
    }

    return {
        first_name: toTrimmedString(body.first_name),
        last_name: toTrimmedString(body.last_name),
        address_1: toTrimmedString(body.address_1),
        address_2: toTrimmedString(body.address_2),
        city: toTrimmedString(body.city),
        province: toTrimmedString(body.province),
        postal_code: toTrimmedString(body.postal_code),
        country_code: toTrimmedString(body.country_code).toLowerCase(),
        phone,
        company: toTrimmedString(body.company)
    }
}

// An address in the customer's address book.
export function validateCustomerAddressPayload(input: unknown): CustomerAddressPayload {
    const body = requireAddressRecord(input)
    const address = validateAddress(body)
    const { metadata, is_default_shipping, is_default_billing, address_name } = body

    return {
        ...address,
        address_name: toTrimmedString(address_name),
        metadata: isRecord(metadata) ? metadata : {},
        is_default_shipping: is_default_shipping === true,
        is_default_billing: is_default_billing === true
    }
}
