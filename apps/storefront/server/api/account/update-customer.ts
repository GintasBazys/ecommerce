import { customerError } from "#server/utils/errors"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import { API_ERROR_MESSAGES } from "~~/shared/api-errors"

export default defineEventHandler(async (event) => {
    const body = await readBody(event)
    const accessToken = getCookie(event, "connect.sid")
    if (!accessToken) {
        throw customerError(401, API_ERROR_MESSAGES.signInRequired)
    }

    return fetchMedusaJson(
        event,
        "/store/customers/me",
        {
            method: "POST",
            headers: { Authorization: `Bearer ${accessToken}` },
            body: JSON.stringify(body)
        }
    )
})
