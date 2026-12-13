import { fetchMedusaJson, toUpstreamError } from "#server/utils/medusa-proxy"
import { LIMIT } from "@/utils/consts"
import { API_ERROR_MESSAGES } from "~~/shared/api-errors"

export default defineEventHandler(async (event) => {
    const query = getQuery(event)

    const productId = query.product_id
    const limit = query.limit !== undefined && query.limit !== null ? String(query.limit) : String(LIMIT)
    const offset = query.offset !== undefined && query.offset !== null ? String(query.offset) : "0"

    if (!productId) {
        throw createError({ statusCode: 400, statusMessage: API_ERROR_MESSAGES.invalidRequest })
    }

    const queryParams = new URLSearchParams({
        limit,
        offset
    })

    try {
        return await fetchMedusaJson(event, `/store/products/${productId}/reviews?${queryParams.toString()}`, {
            method: "GET"
        })
    } catch (error: unknown) {
        throw toUpstreamError(error, "Failed to fetch product reviews")
    }
})
