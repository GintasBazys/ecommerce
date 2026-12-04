import { assertMedusaResponse, fetchMedusaResponse } from "#server/utils/medusa-proxy"

export default defineEventHandler(async (event) => {
    const body = await readBody<{ email?: unknown; variant_id?: unknown }>(event)
    if (typeof body?.email !== "string" || typeof body?.variant_id !== "string") {
        throw createError({ statusCode: 400, statusMessage: "Email and variant are required" })
    }
    const token = getCookie(event, "connect.sid")
    const response = await fetchMedusaResponse(event, "/store/restock-requests", {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: JSON.stringify({ email: body.email, variant_id: body.variant_id })
    })
    await assertMedusaResponse(response, "Could not save your restock request")
    return { success: true }
})
