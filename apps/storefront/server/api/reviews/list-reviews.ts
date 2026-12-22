import { fetchMedusaJson, toUpstreamError } from "#server/utils/medusa-proxy"
import { parseListingPage } from "#server/utils/query"
import { requireMedusaId } from "#server/utils/request"
import { LIMIT } from "@/utils/consts"

export default defineEventHandler(async (event) => {
    const query = getQuery(event)

    const productId = requireMedusaId(query.product_id, "prod")
    const { limit, offset } = parseListingPage(query, { defaultLimit: LIMIT, maxLimit: 48 })
    const queryParams = new URLSearchParams({ limit: String(limit), offset: String(offset) })

    try {
        return await fetchMedusaJson(event, `/store/products/${productId}/reviews?${queryParams.toString()}`, {
            method: "GET"
        })
    } catch (error: unknown) {
        throw toUpstreamError(error, "Failed to fetch product reviews")
    }
})
