import { customerError } from "#server/utils/errors"
import { assertMedusaResponse, fetchMedusaResponse, safeJson, toUpstreamError } from "#server/utils/medusa-proxy"
import { requireTurnstile } from "#server/utils/turnstile"
import { getPasswordError, toPassword, toTrimmedString } from "~~/shared/validation"

type ResetPasswordBody = {
    token?: string
    email?: string
    password?: string
    turnstileToken?: unknown
}

type ResetPasswordResponse = {
    success?: boolean
    message?: string
}

export default defineEventHandler(async (event) => {
    const body = await readBody<ResetPasswordBody>(event)
    const token = toTrimmedString(body?.token)
    const email = toTrimmedString(body?.email)
    const password = toPassword(body?.password)

    if (!token || !email || !password) {
        throw customerError(400, "api.resetPassword.incompleteLink")
    }

    const passwordError = getPasswordError(password)
    if (passwordError) {
        throw customerError(400, passwordError)
    }

    await requireTurnstile(event, body?.turnstileToken, "password_update")

    try {
        const response = await fetchMedusaResponse(event, "/auth/customer/emailpass/update", {
            method: "POST",
            includePublishableKey: false,
            headers: {
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ email, password })
        })

        if (response.status === 401) {
            throw customerError(401, "api.resetPassword.expired")
        }

        if (!response.ok && response.status < 500) {
            throw customerError(400, "api.resetPassword.failed")
        }

        await assertMedusaResponse(response)

        const result = await safeJson<ResetPasswordResponse>(response)

        return { success: result?.success ?? true, message: result?.message || "Password reset successful" }
    } catch (error: unknown) {
        throw toUpstreamError(error, "Error resetting password")
    }
})
