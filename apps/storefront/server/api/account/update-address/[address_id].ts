import { requireSessionToken } from "#server/utils/auth-token"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"

export default defineEventHandler(async (event) => {
    const accessToken = requireSessionToken(event)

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
