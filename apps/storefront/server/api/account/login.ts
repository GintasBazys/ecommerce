import { canTrackServerAnalytics, useServerPostHog } from "../../utils/posthog"

import type { CustomerDTO } from "@medusajs/types"

import { tokenHasCustomer } from "#server/utils/auth-token"
import {
    assertMedusaResponse,
    fetchMedusaJson,
    fetchMedusaResponse,
    forwardSetCookies,
    getIncomingCookie,
    getSetCookieHeaders,
    mergeCookieHeader,
    toUpstreamError
} from "#server/utils/medusa-proxy"
import { requireTurnstile } from "#server/utils/turnstile"
import { API_ERROR_CODES } from "~~/shared/api-errors"
import { isValidEmail, toPassword, toTrimmedString } from "~~/shared/validation"

type LoginBody = {
    email?: string
    password?: string
    turnstileToken?: string
}

type AuthTokenResponse = {
    token?: string
}

type CustomerResponse = {
    customer?: CustomerDTO | null
}

type HandledError = {
    statusCode?: number
    status?: number
    statusMessage?: string
    message?: string
}

const INVALID_CREDENTIALS_MESSAGE = "Email or password is incorrect. Please check your details and try again."
const PASSWORD_SETUP_REQUIRED_MESSAGE =
    "Password sign-in isn't set up for this email yet. Reset your password to add it to your account, or create an account to finish signing up."

function isInvalidCredentialsError(error: unknown): boolean {
    if (!error || typeof error !== "object") {
        return false
    }

    const handledError = error as HandledError
    const statusCode = handledError.statusCode ?? handledError.status
    const message = `${handledError.statusMessage || ""} ${handledError.message || ""}`.toLowerCase()

    return statusCode === 401 || message.includes("invalid credentials") || message.includes("unauthorized")
}

export default defineEventHandler(async (event) => {
    const body = await readBody<LoginBody>(event)

    const email = toTrimmedString(body?.email)
    const password = toPassword(body?.password)

    if (!email || !password) {
        throw createError({ statusCode: 400, statusMessage: "Email and password are required" })
    }

    if (!isValidEmail(email)) {
        throw createError({ statusCode: 400, statusMessage: "Enter a valid email address" })
    }

    await requireTurnstile(event, body?.turnstileToken, "login")

    try {
        const tokenData = await fetchMedusaJson<AuthTokenResponse>(event, "/auth/customer/emailpass", {
            method: "POST",
            includePublishableKey: false,
            body: JSON.stringify({ email, password })
        })

        if (!tokenData.token) {
            throw createError({ statusCode: 401, statusMessage: INVALID_CREDENTIALS_MESSAGE, data: { code: API_ERROR_CODES.invalidCredentials } })
        }

        // The password is right but the login has no customer: a sign-up that stopped before the
        // customer was created, or a password added to an email whose account came from Google or
        // Facebook sign-in. A password reset links the latter (backend: linkEmailpassIdentityToCustomer).
        if (!tokenHasCustomer(tokenData.token)) {
            throw createError({ statusCode: 403, statusMessage: PASSWORD_SETUP_REQUIRED_MESSAGE, data: { code: API_ERROR_CODES.passwordSetupRequired } })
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
        await assertMedusaResponse(sessionResponse, "We couldn't sign you in. Please try again.")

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
                event: "server_user_signed_in",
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
        if (isInvalidCredentialsError(error)) {
            throw createError({ statusCode: 401, statusMessage: INVALID_CREDENTIALS_MESSAGE, data: { code: API_ERROR_CODES.invalidCredentials } })
        }

        throw toUpstreamError(error, "Login failed")
    }
})
