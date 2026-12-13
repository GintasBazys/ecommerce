import { customerError } from "#server/utils/errors"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import { API_ERROR_MESSAGES } from "~~/shared/api-errors"

export default defineEventHandler(async (event) => {
    const accessToken = getCookie(event, "connect.sid")
    if (!accessToken) {
        throw customerError(401, API_ERROR_MESSAGES.signInRequired)
    }

    const { address_id } = event.context.params as { address_id: string }

    const body = validateCustomerAddressPayload(await readBody(event))
    return fetchMedusaJson(
        event,
        `/store/customers/me/addresses/${address_id}`,
        {
            method: "POST",
            headers: { Authorization: `Bearer ${accessToken}` },
            body: JSON.stringify(body)
        }
    )
})
