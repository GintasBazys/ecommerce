import { hasSessionCookie } from "#server/utils/auth-token"
import { customerError } from "#server/utils/errors"
import { fetchMedusaJson, toUpstreamError } from "#server/utils/medusa-proxy"

export default defineEventHandler(async (event) => {
    const body = await readBody(event)

    // Medusa authenticates the review with the session cookie, which fetchMedusaJson forwards.
    if (!hasSessionCookie(event)) {
        throw customerError(401, "api.reviews.signInRequired")
    }

    try {
        return await fetchMedusaJson(event, "/store/reviews", {
            method: "POST",
            body: JSON.stringify(body)
        })
    } catch (error: unknown) {
        throw toUpstreamError(error, "Failed to add review")
    }
})
