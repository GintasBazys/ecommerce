import { fetchMedusaResponse, safeJson, toUpstreamError } from "#server/utils/medusa-proxy"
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
        throw createError({ statusCode: 400, statusMessage: "This reset link is incomplete. Please open the link from your email again." })
    }

    const passwordError = getPasswordError(password)
    if (passwordError) {
        throw createError({ statusCode: 400, statusMessage: passwordError })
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

        if (!response.ok) {
            if (response.status === 401) {
                throw createError({
                    statusCode: 401,
                    statusMessage: "This reset link has expired or has already been used. Please request a new password reset email."
                })
            }

            throw createError({
                statusCode: response.status,
                statusMessage: "We couldn't reset your password. Please request a new reset email and try again."
            })
        }

        const result = await safeJson<ResetPasswordResponse>(response)

        return { success: result?.success ?? true, message: result?.message || "Password reset successful" }
    } catch (error: unknown) {
        throw toUpstreamError(error, "Error resetting password")
    }
})
