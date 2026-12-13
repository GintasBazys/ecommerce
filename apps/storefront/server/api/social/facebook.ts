import { assertMedusaResponse, fetchMedusaResponse, safeJson, toUpstreamError } from "#server/utils/medusa-proxy"
import { API_ERROR_MESSAGES } from "~~/shared/api-errors"

export default defineEventHandler(async (event) => {
    try {
        const body = await readBody(event).catch(() => ({}))

        const response = await fetchMedusaResponse(event, "/auth/customer/facebook", {
            method: "POST",
            body: JSON.stringify(body)
        })

        await assertMedusaResponse(response, "We couldn't sign you in with Facebook. Please try again.")
        const payload = await safeJson<{ success?: boolean; location?: string | null }>(response)

        if (payload === null) {
            throw createError({ statusCode: 502, statusMessage: API_ERROR_MESSAGES.unavailable })
        }

        return payload
    } catch (error: unknown) {
        throw toUpstreamError(error, "Social login failed")
    }
})
