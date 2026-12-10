import { canTrackServerAnalytics, useServerPostHog } from "../../utils/posthog"

import type { CustomerDTO } from "@medusajs/types"
import type { H3Event } from "h3"

import {
    assertMedusaResponse,
    fetchMedusaJson,
    fetchMedusaResponse,
    forwardSetCookies,
    getIncomingCookie,
    getSetCookieHeaders,
    mergeCookieHeader,
    safeJson,
    toUpstreamError
} from "#server/utils/medusa-proxy"
import { requireTurnstile } from "#server/utils/turnstile"
import { API_ERROR_CODES } from "~~/shared/api-errors"
import { getPasswordError, isValidEmail, toPassword, toTrimmedString } from "~~/shared/validation"

type RegisterBody = {
    email?: string
    password?: string
    first_name?: string
    last_name?: string
    turnstileToken?: string
}

type AuthTokenResponse = {
    token?: string
}

type CustomerResponse = {
    customer?: CustomerDTO | null
}

function loginWithPassword(event: H3Event, email: string, password: string) {
    return fetchMedusaJson<AuthTokenResponse>(event, "/auth/customer/emailpass", {
        method: "POST",
        includePublishableKey: false,
        body: JSON.stringify({ email, password })
    })
}

function emailTakenError() {
    return createError({
        statusCode: 409,
        statusMessage: "An account with this email already exists. Sign in or reset your password instead.",
        data: { code: API_ERROR_CODES.emailTaken }
    })
}

// Whether a Medusa auth token already belongs to a customer (its actor_id is set). The token comes
// straight from Medusa and is only read here to choose the error, never trusted for access.
function tokenHasCustomer(token: string): boolean {
    try {
        const payload = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8")) as { actor_id?: unknown }
        return typeof payload.actor_id === "string" && payload.actor_id.length > 0
    } catch {
        return false
    }
}

// Returns a token for creating the customer. An email that already has a password identity (an
// admin user, or a sign-up that stopped before the customer was created) cannot be registered
// again; as Medusa recommends, logging in with that same password yields the token instead.
// When that login fails, or the identity already has a customer, the email is taken.
async function registerAuthIdentity(event: H3Event, email: string, password: string): Promise<string> {
    const response = await fetchMedusaResponse(event, "/auth/customer/emailpass/register", {
        method: "POST",
        includePublishableKey: false,
        body: JSON.stringify({ email, password })
    })

    if (response.ok) {
        const data = await safeJson<AuthTokenResponse>(response)
        if (data?.token) {
            return data.token
        }
        throw createError({ statusCode: 502, statusMessage: "Invalid Medusa response" })
    }

    const registerError = await assertMedusaResponse(response, "Registration failed").catch((error: unknown) => error)
    if (response.status !== 401) {
        throw registerError
    }

    const existing = await loginWithPassword(event, email, password).catch(() => null)
    if (!existing?.token || tokenHasCustomer(existing.token)) {
        throw emailTakenError()
    }
    return existing.token
}

export default defineEventHandler(async (event) => {
    const body = await readBody<RegisterBody>(event)

    const email = toTrimmedString(body?.email)
    const password = toPassword(body?.password)
    const firstName = toTrimmedString(body?.first_name)
    const lastName = toTrimmedString(body?.last_name)

    if (!email || !password || !firstName || !lastName) {
        throw createError({ statusCode: 400, statusMessage: "Missing registration fields" })
    }

    if (!isValidEmail(email)) {
        throw createError({ statusCode: 400, statusMessage: "Enter a valid email address" })
    }

    const passwordError = getPasswordError(password)
    if (passwordError) {
        throw createError({ statusCode: 400, statusMessage: passwordError })
    }

    await requireTurnstile(event, body?.turnstileToken, "register")

    try {
        // Medusa creates a customer only for a registered auth identity: register the email and
        // password first, then create the customer with the registration token.
        const registrationToken = await registerAuthIdentity(event, email, password)

        // Medusa answers 422 when a customer with this email already has an account, for example one
        // created through Google or Facebook sign-in, which has no password identity to collide with.
        await fetchMedusaJson(event, "/store/customers", {
            method: "POST",
            headers: { Authorization: `Bearer ${registrationToken}` },
            body: JSON.stringify({
                email,
                first_name: firstName,
                last_name: lastName
            })
        }).catch((error: unknown) => {
            throw (error as { statusCode?: number }).statusCode === 422 ? emailTakenError() : error
        })

        // The registration token is not linked to the new customer, so log in for a session token.
        const tokenData = await loginWithPassword(event, email, password)

        if (!tokenData.token) {
            throw createError({ statusCode: 401, statusMessage: "Could not login after registration" })
        }

        const incomingCookie = getIncomingCookie(event)
        const sessionResponse = await fetchMedusaResponse(event, "/auth/session", {
            method: "POST",
            includePublishableKey: false,
            cookie: incomingCookie,
            headers: {
                Authorization: `Bearer ${tokenData.token}`
            }
        })

        const setCookieHeaders = getSetCookieHeaders(sessionResponse)
        forwardSetCookies(event, setCookieHeaders)
        await assertMedusaResponse(sessionResponse, "Could not start session")

        const customerData = await fetchMedusaJson<CustomerResponse>(event, "/store/customers/me", {
            method: "GET",
            cookie: mergeCookieHeader(incomingCookie, setCookieHeaders)
        })

        const sessionId = getHeader(event, "x-posthog-session-id")
        const distinctId = getHeader(event, "x-posthog-distinct-id")

        if (distinctId && canTrackServerAnalytics(event)) {
            const posthog = useServerPostHog()
            posthog?.capture({
                distinctId,
                event: "server_user_registered",
                // No email: analytics identify customers by id only.
                properties: {
                    $session_id: sessionId
                }
            })
        }

        return {
            success: true,
            customer: customerData.customer ?? null
        }
    } catch (error: unknown) {
        throw toUpstreamError(error, "Registration failed")
    }
})
