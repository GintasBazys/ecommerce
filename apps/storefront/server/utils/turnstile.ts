import type { H3Event } from "h3"

import { API_ERROR_CODES, API_ERROR_MESSAGES } from "~~/shared/api-errors"

type TurnstileVerificationResponse = {
    success: boolean
    action?: string
    hostname?: string
    "error-codes"?: string[]
}

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"
const SITEVERIFY_TIMEOUT_MS = 10_000
// Cloudflare documents tokens of up to 2048 characters.
const MAX_TOKEN_LENGTH = 2048
// Cloudflare's dummy test keys answer with this action and the hostname "example.com".
const TEST_ACTION = "test"

function getTurnstileSecretKey(event: H3Event) {
    const runtimeConfig = useRuntimeConfig(event)

    return (
        (typeof runtimeConfig.turnstileSecretKey === "string" ? runtimeConfig.turnstileSecretKey : "") ||
        process.env.NUXT_TURNSTILE_SECRET_KEY ||
        process.env.TURNSTILE_SECRET_KEY ||
        ""
    )
}

// Which tokens this deployment accepts. In production a token must come from the storefront's own pages,
// so a missing hostname list is an error rather than a skipped check, and tokens from Cloudflare's test keys
// (which carry no real action or hostname) mean the real keys are not configured.
type TurnstilePolicy = {
    hostnames: Set<string>
    allowTestKeys: boolean
}

// Hostnames from NUXT_TURNSTILE_HOSTNAMES (comma separated) when set, otherwise the site URL's host.
// Lowercased, since siteverify reports the hostname as the browser had it.
function getTurnstilePolicy(event: H3Event): TurnstilePolicy {
    const runtimeConfig = useRuntimeConfig(event)
    const configured = runtimeConfig.turnstileHostnames ? runtimeConfig.turnstileHostnames.split(",") : [hostnameOf(runtimeConfig.public.SITE_URL)]
    const hostnames = new Set(configured.map((hostname) => hostname.trim().toLowerCase()).filter(Boolean))
    const isProduction = process.env.NODE_ENV === "production"

    if (isProduction && hostnames.size === 0) {
        console.error("Turnstile hostname check is not configured. Set NUXT_TURNSTILE_HOSTNAMES or NUXT_PUBLIC_SITE_URL.")
        throw createError({ statusCode: 500, statusMessage: API_ERROR_MESSAGES.generic })
    }

    return { hostnames, allowTestKeys: !isProduction }
}

function hostnameOf(url: string): string {
    try {
        return new URL(url).hostname
    } catch {
        return ""
    }
}

function getRequestRemoteIp(event: H3Event) {
    return (
        getHeader(event, "cf-connecting-ip") ||
        getHeader(event, "x-forwarded-for")?.split(",")[0]?.trim() ||
        getRequestIP(event, { xForwardedFor: true }) ||
        undefined
    )
}

function verificationFailed() {
    return createError({ statusCode: 400, statusMessage: "We couldn't verify that you're human. Please try again.", data: { code: API_ERROR_CODES.verificationFailed } })
}

// Rejects the request unless it carries a valid Turnstile token for this form's action, issued on one of the
// storefront's own hostnames. Every Turnstile-protected route calls this with the raw `turnstileToken` from its body.
export async function requireTurnstile(event: H3Event, token: unknown, action: string): Promise<void> {
    const trimmedToken = typeof token === "string" ? token.trim() : ""

    if (!trimmedToken) {
        throw createError({ statusCode: 400, statusMessage: "Please complete the security check and try again.", data: { code: API_ERROR_CODES.verificationFailed } })
    }

    if (trimmedToken.length > MAX_TOKEN_LENGTH) {
        throw verificationFailed()
    }

    await verifyTurnstileToken(event, trimmedToken, action)
}

async function verifyTurnstileToken(event: H3Event, token: string, action: string) {
    const turnstileSecretKey = getTurnstileSecretKey(event)

    if (!turnstileSecretKey) {
        console.error("Turnstile secret key is missing. Set NUXT_TURNSTILE_SECRET_KEY and restart the Nuxt server.")
        throw createError({
            statusCode: 500,
            statusMessage: API_ERROR_MESSAGES.generic
        })
    }

    const policy = getTurnstilePolicy(event)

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
        verificationResult = await $fetch<TurnstileVerificationResponse>(SITEVERIFY_URL, {
            method: "POST",
            body: verificationBody,
            timeout: SITEVERIFY_TIMEOUT_MS
        })
    } catch (error) {
        console.error("Turnstile verification request failed", error)
        throw createError({ statusCode: 502, statusMessage: "We couldn't verify that you're human. Please try again.", data: { code: API_ERROR_CODES.verificationFailed } })
    }

    if (!isAcceptedToken(verificationResult, action, policy)) {
        console.warn("Turnstile token rejected", {
            action: verificationResult?.action,
            hostname: verificationResult?.hostname,
            errors: verificationResult?.["error-codes"]
        })
        throw verificationFailed()
    }
}

function isAcceptedToken(result: TurnstileVerificationResponse | undefined, action: string, policy: TurnstilePolicy): boolean {
    if (!result?.success) {
        return false
    }

    if (result.action === TEST_ACTION) {
        return policy.allowTestKeys
    }

    const hostname = result.hostname?.toLowerCase() || ""

    return result.action === action && (policy.hostnames.size === 0 || policy.hostnames.has(hostname))
}
