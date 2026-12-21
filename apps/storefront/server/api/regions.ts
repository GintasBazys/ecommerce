import { randomUUID } from "node:crypto"

import type { RegionDTO } from "@medusajs/types"
import type { H3Event } from "h3"

import { genericError } from "#server/utils/errors"
import { fetchMedusaResponse, getDependencyFailure, safeJson } from "#server/utils/medusa-proxy"
import { definePublicCachedFunction } from "#server/utils/public-cache"
import { normalizeRegionsPayload } from "#server/utils/region"
import { getApiErrorStatus } from "~~/shared/api-errors"

type FailureCategory = "configuration" | "invalid_response" | "network" | "timeout" | "upstream_client" | "upstream_server"

// Every page needs the regions, so they are cached per language; a failed load is logged and never cached.
const fetchRegions = definePublicCachedFunction("regions", async (event: H3Event) => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 3000)
    const correlationId = randomUUID()

    // Logs one allowlisted event for this request; the shopper gets generic copy.
    function fail(category: FailureCategory, mappedStatus: number, upstreamStatus?: number, malformedEntryCount?: number) {
        console.error("Regional dependency request failed", {
            operation: "list_regions",
            failureCategory: category,
            mappedStatus,
            ...(upstreamStatus === undefined ? {} : { upstreamStatus }),
            ...(malformedEntryCount === undefined ? {} : { malformedEntryCount }),
            correlationId
        })
        return genericError(mappedStatus)
    }

    try {
        const response = await fetchMedusaResponse(event, "/store/regions", { signal: controller.signal, cookie: "" }).catch((error: unknown) => {
            // fetchMedusaResponse has already turned a network failure or timeout into a 503; anything else it
            // throws is a 500 (a missing Medusa URL, an unexpected fetch error).
            throw fail(getDependencyFailure(error) ?? "configuration", getApiErrorStatus(error) ?? 500)
        })

        if (!response.ok) {
            const mappedStatus = response.status >= 500 ? 502 : response.status
            throw fail(response.status >= 500 ? "upstream_server" : "upstream_client", mappedStatus, response.status)
        }

        const payload = await safeJson<unknown>(response)
        if (payload === null) {
            throw fail("invalid_response", 502, response.status)
        }

        const normalized = normalizeRegionsPayload(payload)
        if (!normalized.regions.length) {
            const malformedEntryCount = Object.values(normalized.malformed).reduce((total, count) => total + count, 0)
            throw fail("invalid_response", 502, response.status, malformedEntryCount)
        }

        return { regions: normalized.regions as unknown as RegionDTO[] }
    } finally {
        clearTimeout(timer)
    }
})

export default defineEventHandler((event) => {
    setHeader(event, "Cache-Control", "no-store")
    return fetchRegions(event)
})
