import { canTrackServerAnalytics, useServerPostHog } from "../../utils/posthog"

import type { CustomerDTO } from "@medusajs/types"
import type { H3Event } from "h3"

import { fetchPasswordLoginToken, tokenHasCustomer } from "#server/utils/auth-token"
import { serverFailure, customerError } from "#server/utils/errors"
import {
    assertMedusaResponse,
    fetchMedusaJson,
    fetchMedusaResponse,
    forwardSetCookies,
    getIncomingCookie,
    getRequestLocale,
    getSetCookieHeaders,
    mergeCookieHeader,
    safeJson,
    toUpstreamError
} from "#server/utils/medusa-proxy"
import { requireTurnstile } from "#server/utils/turnstile"
import { API_ERROR_CODES, getApiErrorStatus } from "~~/shared/api-errors"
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

function emailTakenError() {
    return customerError(409, "api.register.emailTaken", { code: API_ERROR_CODES.emailTaken })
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

    // Medusa answers 401 when the email already has a password identity.
    if (response.status === 401) {
        const existingToken = await fetchPasswordLoginToken(event, email, password).catch(() => null)
        if (!existingToken || tokenHasCustomer(existingToken)) {
            throw emailTakenError()
        }
        return existingToken
    }

    await assertMedusaResponse(response)

    const data = await safeJson<AuthTokenResponse>(response)
    if (!data?.token) {
        throw serverFailure(502, "Medusa registration returned no token")
    }
    return data.token
}

export default defineEventHandler(async (event) => {
    const body = await readBody<RegisterBody>(event)

    const email = toTrimmedString(body?.email)
    const password = toPassword(body?.password)
    const firstName = toTrimmedString(body?.first_name)
    const lastName = toTrimmedString(body?.last_name)

    if (!email || !password || !firstName || !lastName) {
        throw customerError(400, "api.register.required")
    }

    if (!isValidEmail(email)) {
        throw customerError(400, "api.validation.email")
    }

    const passwordError = getPasswordError(password)
    if (passwordError) {
        throw customerError(400, passwordError)
    }

    await requireTurnstile(event, body?.turnstileToken, "register")

    try {
        // Medusa creates a customer only for a registered auth identity: register the email and
        // password first, then create the customer with the registration token.
        const registrationToken = await registerAuthIdentity(event, email, password)

        // Medusa answers 422 when a customer with this email already has an account, for example one
        // created through Google or Facebook sign-in, which has no password identity to collide with.
        // The shopper's locale is kept on the customer, so Medusa emails them in the language they signed
        // up in (apps/backend/src/lib/customer-locale.ts).
        const locale = getRequestLocale(event)
        await fetchMedusaJson(event, "/store/customers", {
            method: "POST",
            headers: { Authorization: `Bearer ${registrationToken}` },
            body: JSON.stringify({
                email,
                first_name: firstName,
                last_name: lastName,
                ...(locale ? { metadata: { locale } } : {})
            })
        }).catch((error: unknown) => {
            throw getApiErrorStatus(error) === 422 ? emailTakenError() : error
        })

        // The registration token is not linked to the new customer, so log in for a session token.
        const sessionToken = await fetchPasswordLoginToken(event, email, password)

        if (!sessionToken) {
            throw customerError(401, "api.register.signInFailed")
        }

        const incomingCookie = getIncomingCookie(event)
        const sessionResponse = await fetchMedusaResponse(event, "/auth/session", {
            method: "POST",
            includePublishableKey: false,
            cookie: incomingCookie,
            headers: {
                Authorization: `Bearer ${sessionToken}`
            }
        })

        const setCookieHeaders = getSetCookieHeaders(sessionResponse)
        forwardSetCookies(event, setCookieHeaders)
        await assertMedusaResponse(sessionResponse)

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
        throw toUpstreamError(error, "Customer registration failed")
    }
})
