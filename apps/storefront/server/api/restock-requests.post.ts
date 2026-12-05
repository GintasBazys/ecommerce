import { assertMedusaResponse, fetchMedusaResponse } from "#server/utils/medusa-proxy"
import { verifyTurnstileToken } from "#server/utils/turnstile"

const ALLOWED_TURNSTILE_ACTIONS = new Set(["restock", "test"])

export default defineEventHandler(async (event) => {
    const body = await readBody<{ email?: unknown; variant_id?: unknown; turnstileToken?: unknown }>(event)
    if (typeof body?.email !== "string" || typeof body?.variant_id !== "string") {
        throw createError({ statusCode: 400, statusMessage: "Email and variant are required" })
    }
    if (typeof body.turnstileToken !== "string" || !body.turnstileToken) {
        throw createError({ statusCode: 400, statusMessage: "Security verification is required" })
    }
    await verifyTurnstileToken(event, body.turnstileToken, ALLOWED_TURNSTILE_ACTIONS)
    const token = getCookie(event, "connect.sid")
    const response = await fetchMedusaResponse(event, "/store/restock-requests", {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: JSON.stringify({ email: body.email, variant_id: body.variant_id })
    })
    await assertMedusaResponse(response, "Could not save your restock request")
    return { success: true }
})
