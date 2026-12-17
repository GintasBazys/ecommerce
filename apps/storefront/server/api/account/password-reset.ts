import { customerError } from "#server/utils/errors"
import { fetchMedusaResponse, getRequestLocale } from "#server/utils/medusa-proxy"
import { requireTurnstile } from "#server/utils/turnstile"
import { isValidEmail, toTrimmedString } from "~~/shared/validation"

const PASSWORD_RESET_RESPONSE = {
    statusCode: 200,
    message: "If an account exists with the specified email, it will receive instructions to reset the password."
}

// Sends a reset email through Medusa. Turnstile stops bots from flooding inboxes with reset emails,
// and the answer is the same whether or not the account exists.
export default defineEventHandler(async (event) => {
    const body = await readBody<{ email?: unknown; turnstileToken?: unknown }>(event)
    const email = toTrimmedString(body?.email)

    if (!isValidEmail(email)) {
        throw customerError(400, "api.validation.email")
    }

    await requireTurnstile(event, body?.turnstileToken, "password_reset")

    // The page's locale rides along in the reset event's metadata, so the email is written in the language
    // the shopper asked in (apps/backend/src/subscribers/handle-reset.ts).
    const locale = getRequestLocale(event)
    try {
        const response = await fetchMedusaResponse(event, "/auth/customer/emailpass/reset-password", {
            method: "POST",
            includePublishableKey: false,
            body: JSON.stringify({ identifier: email, ...(locale ? { metadata: { locale } } : {}) })
        })

        if (!response.ok) {
            console.error("Password reset request was not accepted by Medusa", { status: response.status })
        }
    } catch (error) {
        console.error("Server error during password reset:", error)
    }

    return PASSWORD_RESET_RESPONSE
})
