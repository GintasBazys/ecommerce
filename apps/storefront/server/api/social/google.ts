import { assertMedusaResponse, fetchMedusaResponse, safeJson, toUpstreamError } from "#server/utils/medusa-proxy"
import { API_ERROR_MESSAGES } from "~~/shared/api-errors"

export default defineEventHandler(async (event) => {
    try {
        const backendResponse = await fetchMedusaResponse(event, "/auth/customer/google", {
            method: "POST",
            body: JSON.stringify(await readBody(event))
        })

        await assertMedusaResponse(backendResponse)
        const payload = await safeJson<{ success?: boolean; location?: string | null }>(backendResponse)

        if (payload === null) {
            throw createError({ statusCode: 502, statusMessage: API_ERROR_MESSAGES.generic })
        }

        return payload
    } catch (error: unknown) {
        throw toUpstreamError(error, "Social login failed")
    }
})
