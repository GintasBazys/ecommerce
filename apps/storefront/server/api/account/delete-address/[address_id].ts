import { requireSessionToken } from "#server/utils/auth-token"
import { genericError } from "#server/utils/errors"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import { requireMedusaId } from "#server/utils/request"

export default defineEventHandler(async (event) => {
    // Not on GET, which a link on another site could send with the shopper's cookies.
    if (event.method !== "DELETE") {
        throw genericError(405)
    }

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
