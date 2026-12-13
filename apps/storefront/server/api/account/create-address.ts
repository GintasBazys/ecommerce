import { requireSessionToken } from "#server/utils/auth-token"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"

export default defineEventHandler(async (event) => {
    const accessToken = requireSessionToken(event)

    const body = validateCustomerAddressPayload(await readBody(event))

    return fetchMedusaJson(
        event,
        "/store/customers/me/addresses",
        {
            method: "POST",
            headers: { Authorization: `Bearer ${accessToken}` },
            body: JSON.stringify(body)
        }
    )
})
