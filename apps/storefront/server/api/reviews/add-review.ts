import { fetchMedusaJson, toUpstreamError } from "#server/utils/medusa-proxy"

export default defineEventHandler(async (event) => {
    const body = await readBody(event)

    // Medusa authenticates the review with the session cookie, which fetchMedusaJson forwards.
    if (!getCookie(event, "connect.sid")) {
        throw createError({ statusCode: 401, statusMessage: "Please sign in to write a review." })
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
