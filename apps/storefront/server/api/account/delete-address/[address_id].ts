import { requireSessionToken } from "#server/utils/auth-token"
import { genericError } from "#server/utils/errors"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import { isMedusaId } from "#server/utils/request"

export default defineEventHandler(async (event) => {
    const accessToken = requireSessionToken(event)

    const addressId = getRouterParam(event, "address_id")
    if (!isMedusaId(addressId, "cuaddr")) {
        throw genericError(400)
    }

    return fetchMedusaJson(
        event,
        `/store/customers/me/addresses/${addressId}`,
        {
            method: "DELETE",
            headers: { Authorization: `Bearer ${accessToken}` }
        }
    )
})
