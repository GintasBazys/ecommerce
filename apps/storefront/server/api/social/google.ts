import { serverFailure } from "#server/utils/errors"
import { assertMedusaResponse, fetchMedusaResponse, safeJson, toUpstreamError } from "#server/utils/medusa-proxy"

export default defineEventHandler(async (event) => {
    try {
        const backendResponse = await fetchMedusaResponse(event, "/auth/customer/google", {
            method: "POST",
            body: JSON.stringify(await readBody(event))
        })

        await assertMedusaResponse(backendResponse)
        const payload = await safeJson<{ success?: boolean; location?: string | null }>(backendResponse)

        if (payload === null) {
            throw serverFailure(502, "Medusa returned an unreadable Google sign-in response")
        }

        return payload
    } catch (error: unknown) {
        throw toUpstreamError(error, "Social login failed")
    }
})
