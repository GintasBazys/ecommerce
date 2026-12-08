import type { H3Event } from "h3"

import { API_ERROR_CODES } from "~~/shared/api-errors"

type TurnstileVerificationResponse = {
    success: boolean
    action?: string
}

function getTurnstileSecretKey(event: H3Event) {
    const runtimeConfig = useRuntimeConfig(event)

    return (
        (typeof runtimeConfig.turnstileSecretKey === "string" ? runtimeConfig.turnstileSecretKey : "") ||
        process.env.NUXT_TURNSTILE_SECRET_KEY ||
        process.env.TURNSTILE_SECRET_KEY ||
        ""
    )
}

function getRequestRemoteIp(event: H3Event) {
    return (
        getHeader(event, "cf-connecting-ip") ||
        getHeader(event, "x-forwarded-for")?.split(",")[0]?.trim() ||
        getRequestIP(event, { xForwardedFor: true }) ||
        undefined
    )
}

// Cloudflare's test site keys answer with the action "test", so it is accepted alongside the form's own.
const TEST_ACTION = "test"

// Rejects the request unless it carries a valid Turnstile token for this form's action. Every
// Turnstile-protected route calls this with the raw `turnstileToken` from its body.
export async function requireTurnstile(event: H3Event, token: unknown, action: string): Promise<void> {
    const trimmedToken = typeof token === "string" ? token.trim() : ""

    if (!trimmedToken) {
        throw createError({ statusCode: 400, statusMessage: "Security verification is required", data: { code: API_ERROR_CODES.verificationFailed } })
    }

    await verifyTurnstileToken(event, trimmedToken, action)
}

async function verifyTurnstileToken(event: H3Event, token: string, action: string) {
    const turnstileSecretKey = getTurnstileSecretKey(event)

    if (!turnstileSecretKey) {
        throw createError({
            statusCode: 500,
            statusMessage: "Turnstile secret key is missing. Set NUXT_TURNSTILE_SECRET_KEY and restart the Nuxt server."
        })
    }

    const verificationBody = new URLSearchParams({
        secret: turnstileSecretKey,
        response: token
    })
    const remoteIp = getRequestRemoteIp(event)

    if (remoteIp) {
        verificationBody.set("remoteip", remoteIp)
    }

    let verificationResult: TurnstileVerificationResponse

    try {
        verificationResult = await $fetch<TurnstileVerificationResponse>("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
            method: "POST",
            body: verificationBody
        })
    } catch (error) {
        console.error("Turnstile verification request failed", error)
        throw createError({ statusCode: 502, statusMessage: "Security verification failed", data: { code: API_ERROR_CODES.verificationFailed } })
    }

    if (!verificationResult.success || (verificationResult.action && verificationResult.action !== action && verificationResult.action !== TEST_ACTION)) {
        throw createError({ statusCode: 400, statusMessage: "Security verification failed", data: { code: API_ERROR_CODES.verificationFailed } })
    }
}
