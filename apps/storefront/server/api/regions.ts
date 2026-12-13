import { randomUUID } from "node:crypto"

import type { RegionDTO } from "@medusajs/types"

import { fetchMedusaResponse, safeJson } from "#server/utils/medusa-proxy"
import { normalizeRegionsPayload } from "#server/utils/region"
import { API_ERROR_MESSAGES, getApiErrorStatus } from "~~/shared/api-errors"

type FailureCategory = "configuration" | "invalid_response" | "network" | "timeout" | "upstream_client" | "upstream_server"

function getFailureCategory(error: unknown, statusCode: number): FailureCategory {
    const dependencyFailure = (error as { dependencyFailure?: "network" | "timeout" } | null)?.dependencyFailure

    if (dependencyFailure) {return dependencyFailure}
    if (statusCode === 503) {return "network"}
    if (statusCode === 500) {return "configuration"}
    if (statusCode === 502) {return "upstream_server"}
    return "upstream_client"
}

export default defineEventHandler(async (event) => {
    setHeader(event, "Cache-Control", "no-store")
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 3000)
    const correlationId = randomUUID()
    let logged = false

    function logFailure(category: FailureCategory, mappedStatus: number, upstreamStatus?: number, malformedEntryCount?: number) {
        console.error("Regional dependency request failed", {
            operation: "list_regions",
            failureCategory: category,
            mappedStatus,
            ...(upstreamStatus === undefined ? {} : { upstreamStatus }),
            ...(malformedEntryCount === undefined ? {} : { malformedEntryCount }),
            correlationId
        })
        logged = true
    }

    try {
        const response = await fetchMedusaResponse(event, "/store/regions", {
            signal: controller.signal
        })

        if (!response.ok) {
            const mappedStatus = response.status >= 500 ? 502 : response.status
            logFailure(response.status >= 500 ? "upstream_server" : "upstream_client", mappedStatus, response.status)
            throw createError({ statusCode: mappedStatus, statusMessage: API_ERROR_MESSAGES.generic })
        }

        const payload = await safeJson<unknown>(response)
        if (payload === null) {
            logFailure("invalid_response", 502, response.status)
            throw createError({ statusCode: 502, statusMessage: API_ERROR_MESSAGES.generic })
        }

        const normalized = normalizeRegionsPayload(payload)
        if (!normalized.regions.length) {
            const malformedEntryCount = Object.values(normalized.malformed).reduce((total, count) => total + count, 0)
            logFailure("invalid_response", 502, response.status, malformedEntryCount)
            throw createError({ statusCode: 502, statusMessage: API_ERROR_MESSAGES.generic })
        }

        return { regions: normalized.regions as unknown as RegionDTO[] }
    } catch (error: unknown) {
        // fetchMedusaResponse has already turned a network failure or timeout into a 503.
        const statusCode = getApiErrorStatus(error) ?? 500
        if (!logged) {
            logFailure(getFailureCategory(error, statusCode), statusCode)
        }
        throw createError({ statusCode, statusMessage: API_ERROR_MESSAGES.generic })
    } finally {
        clearTimeout(timer)
    }
})
