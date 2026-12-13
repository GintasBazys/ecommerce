import { customerError } from "#server/utils/errors"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import { LIMIT } from "@/utils/consts"
import { API_ERROR_MESSAGES } from "~~/shared/api-errors"

export default defineEventHandler(async (event) => {
    const accessToken = getCookie(event, "connect.sid")

    if (!accessToken) {
        throw customerError(401, API_ERROR_MESSAGES.signInRequired)
    }

    const query = getQuery(event)

    const limit = query.limit !== undefined && query.limit !== null ? String(query.limit) : LIMIT
    const offset = query.offset !== undefined && query.offset !== null ? String(query.offset) : "0"

    return fetchMedusaJson(
        event,
        `/store/customers/me/addresses?fields=*address_name&limit=${encodeURIComponent(limit)}&offset=${encodeURIComponent(offset)}`,
        {
            method: "GET",
            headers: { Authorization: `Bearer ${accessToken}` }
        }
    )
})
