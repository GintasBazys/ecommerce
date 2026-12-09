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
import { isValidEmail, MIN_PASSWORD_LENGTH, toPassword, toTrimmedString } from "~~/shared/validation"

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

// Returns a token for creating the customer. An email that already has a password identity (an
// admin user, or a sign-up that stopped before the customer was created) cannot be registered
// again; as Medusa recommends, logging in with that same password yields the token instead.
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
    if (!existing?.token) {
        throw registerError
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

    if (password.length < MIN_PASSWORD_LENGTH) {
        throw createError({ statusCode: 400, statusMessage: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` })
    }

    await requireTurnstile(event, body?.turnstileToken, "register")

    try {
        // Medusa creates a customer only for a registered auth identity: register the email and
        // password first, then create the customer with the registration token.
        const registrationToken = await registerAuthIdentity(event, email, password)

        await fetchMedusaJson(event, "/store/customers", {
            method: "POST",
            headers: { Authorization: `Bearer ${registrationToken}` },
            body: JSON.stringify({
                email,
                first_name: firstName,
                last_name: lastName
            })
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
