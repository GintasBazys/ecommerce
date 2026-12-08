import { assertMedusaResponse, fetchMedusaResponse } from "#server/utils/medusa-proxy"
import { requireTurnstile } from "#server/utils/turnstile"

export default defineEventHandler(async (event) => {
    const body = await readBody<{ email?: unknown; variant_id?: unknown; turnstileToken?: unknown }>(event)
    if (typeof body?.email !== "string" || typeof body?.variant_id !== "string") {
        throw createError({ statusCode: 400, statusMessage: "Email and variant are required" })
    }
    await requireTurnstile(event, body.turnstileToken, "restock")
    // A signed-in shopper's session cookie is forwarded, so Medusa links the request to them.
    const response = await fetchMedusaResponse(event, "/store/restock-requests", {
        method: "POST",
        body: JSON.stringify({ email: body.email, variant_id: body.variant_id })
    })
    await assertMedusaResponse(response, "Could not save your restock request")
    return { success: true }
})
