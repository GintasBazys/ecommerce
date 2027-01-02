import { requireSessionToken } from "#server/utils/auth-token"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import { parseListingPage } from "#server/utils/query"
import { LIMIT } from "@/utils/consts"

export default defineEventHandler(async (event) => {
    const accessToken = requireSessionToken(event)

    const { limit, offset } = parseListingPage(getQuery(event), { defaultLimit: LIMIT, maxLimit: 50 })

    return fetchMedusaJson(
        event,
        `/store/customers/me/addresses?fields=*address_name&limit=${limit}&offset=${offset}`,
        {
            method: "GET",
            headers: { Authorization: `Bearer ${accessToken}` }
        }
    )
})
