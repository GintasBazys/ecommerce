import { assertMedusaResponse, fetchMedusaResponse } from "#server/utils/medusa-proxy"
import { requireTurnstile } from "#server/utils/turnstile"

export default defineEventHandler(async (event) => {
    const body = await readBody<{ email?: unknown; variant_id?: unknown; turnstileToken?: unknown }>(event)
    if (typeof body?.email !== "string" || typeof body?.variant_id !== "string") {
        throw createError({ statusCode: 400, statusMessage: "Enter your email address and choose an option." })
    }
    await requireTurnstile(event, body.turnstileToken, "restock")
    // A signed-in shopper's session cookie is forwarded, so Medusa links the request to them.
    const response = await fetchMedusaResponse(event, "/store/restock-requests", {
        method: "POST",
        body: JSON.stringify({ email: body.email, variant_id: body.variant_id })
    })
    await assertMedusaResponse(response, "We couldn't save your request. Please check your email and try again.")
    return { success: true }
})
