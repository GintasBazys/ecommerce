import type { H3Event } from "h3"
import type { ApiMessageKey } from "~~/shared/api-errors"

import { customerError, genericError } from "#server/utils/errors"

// True when the shopper reached the site over HTTPS, including behind a TLS-terminating proxy
// (Caddy, a load balancer) that forwards plain HTTP with `x-forwarded-proto`. Decides whether
// cookies get the `Secure` flag.
export function isSecureRequest(event: H3Event): boolean {
    const forwardedProto = getHeader(event, "x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase()
    const protocol = forwardedProto || getRequestURL(event).protocol.replace(":", "")

    return protocol === "https"
}

// Medusa ids are letters and digits after the model's prefix ("cali_01K…"); a custom model without a prefix
// has a bare ULID. An id from the browser must have this shape before it goes into a Medusa path, so it can only
// name a record and never change the path (a "%2e%2e" segment would otherwise climb a level).
export function isMedusaId(value: unknown, prefix?: string): value is string {
    if (typeof value !== "string") {
        return false
    }

    const id = prefix ? (value.startsWith(`${prefix}_`) ? value.slice(prefix.length + 1) : "") : value
    return /^[a-zA-Z0-9]+$/.test(id)
}

// The id, when it has a Medusa id's shape (isMedusaId). Anything else is refused with `message`, or with generic
// copy when the shopper can do nothing about it.
export function requireMedusaId(value: unknown, prefix?: string, message?: ApiMessageKey): string {
    if (!isMedusaId(value, prefix)) {
        throw message ? customerError(400, message) : genericError(400)
    }

    return value
}
