import type { CustomerDTO } from "@medusajs/types"

import { customerError } from "#server/utils/errors"
import { fetchMedusaResponse, safeJson, toUpstreamError } from "#server/utils/medusa-proxy"

type CustomerResponse = {
    customer?: CustomerDTO | null
}

export default defineEventHandler(async (event) => {
    try {
        const response = await fetchMedusaResponse(event, "/store/customers/me", {
            method: "GET"
        })

        if (response.status === 401) {
            return { success: true, customer: null }
        }

        if (!response.ok) {
            throw customerError(response.status, "We couldn't load your account. Please try again.")
        }

        const data = await safeJson<CustomerResponse>(response)
        return { success: true, customer: data?.customer ?? null }
    } catch (error: unknown) {
        throw toUpstreamError(error, "Failed to load the current customer")
    }
})
