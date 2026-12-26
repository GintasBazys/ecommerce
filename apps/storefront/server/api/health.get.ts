import { genericError } from "#server/utils/errors"
import { fetchMedusaResponse } from "#server/utils/medusa-proxy"

// Readiness: 200 when this server reaches Medusa, 503 when it does not. deploy/hetzner/deploy.sh asks it before
// accepting a release, and an uptime monitor can. The container's own health check stays on /robots.txt, which
// needs no Medusa: restarting the storefront would not bring Medusa back.
export default defineEventHandler(async (event) => {
    setHeader(event, "Cache-Control", "no-store")

    const response = await fetchMedusaResponse(event, "/health", { timeoutMs: 3000, cookie: "", includePublishableKey: false })
    if (!response.ok) {
        throw genericError(503)
    }
    return { status: "ok" }
})
