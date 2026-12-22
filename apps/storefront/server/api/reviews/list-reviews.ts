import { genericError } from "#server/utils/errors"
import { fetchMedusaJson, toUpstreamError } from "#server/utils/medusa-proxy"
import { isMedusaId } from "#server/utils/request"
import { LIMIT } from "@/utils/consts"

export default defineEventHandler(async (event) => {
    const query = getQuery(event)

    const productId = query.product_id
    const limit = query.limit !== undefined && query.limit !== null ? String(query.limit) : String(LIMIT)
    const offset = query.offset !== undefined && query.offset !== null ? String(query.offset) : "0"

    if (!isMedusaId(productId, "prod")) {
        throw genericError(400)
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
