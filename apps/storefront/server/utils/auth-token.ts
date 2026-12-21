import type { H3Event } from "h3"

import { customerError, serverFailure } from "#server/utils/errors"
import { assertMedusaResponse, fetchMedusaResponse, safeJson } from "#server/utils/medusa-proxy"
import { API_ERROR_MESSAGES } from "~~/shared/api-errors"

// Medusa's session cookie, which a signed-in shopper's requests carry.
export const SESSION_COOKIE = "connect.sid"

export function hasSessionCookie(event: H3Event): boolean {
    return Boolean(getCookie(event, SESSION_COOKIE))
}

// The signed-in shopper's Medusa session cookie; without one, the request is refused with sign-in copy.
export function requireSessionToken(event: H3Event): string {
    const token = getCookie(event, SESSION_COOKIE)

    if (!token) {
        throw customerError(401, API_ERROR_MESSAGES.signInRequired)
    }

    return token
}

// Whether a Medusa auth token already belongs to a customer (its actor_id is set). Tokens come straight
// from Medusa and are only read to choose an error message, never trusted for access.
export function tokenHasCustomer(token: string): boolean {
    try {
        const payload = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8")) as { actor_id?: unknown }
        return typeof payload.actor_id === "string" && payload.actor_id.length > 0
    } catch {
        return false
    }
}

// Logs in with Medusa's email and password provider and returns its auth token, or null when Medusa rejects
// the email and password (401). That rejection is an expected answer, so it is not logged as a Medusa failure.
export async function fetchPasswordLoginToken(event: H3Event, email: string, password: string): Promise<string | null> {
    const response = await fetchMedusaResponse(event, "/auth/customer/emailpass", {
        method: "POST",
        includePublishableKey: false,
        body: JSON.stringify({ email, password })
    })

    if (response.status === 401) {
        return null
    }

    await assertMedusaResponse(response)

    const payload = await safeJson<{ token?: string }>(response)
    if (payload === null) {
        throw serverFailure(502, "Medusa returned an unreadable response for /auth/customer/emailpass")
    }

    return payload.token || null
}
