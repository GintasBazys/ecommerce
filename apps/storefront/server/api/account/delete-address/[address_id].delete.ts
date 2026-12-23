import { requireSessionToken } from "#server/utils/auth-token"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import { requireMedusaId } from "#server/utils/request"

export default defineEventHandler(async (event) => {
    const accessToken = requireSessionToken(event)

    const addressId = requireMedusaId(getRouterParam(event, "address_id"), "cuaddr")

    return fetchMedusaJson(
        event,
        `/store/customers/me/addresses/${addressId}`,
        {
            method: "DELETE",
            headers: { Authorization: `Bearer ${accessToken}` }
        }
    )
})
