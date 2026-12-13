import { requireSessionToken } from "#server/utils/auth-token"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"

export default defineEventHandler(async (event) => {
    const body = await readBody(event)
    const accessToken = requireSessionToken(event)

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
