import { genericError } from "#server/utils/errors"
import { fetchMedusaResponse } from "#server/utils/medusa-proxy"

const MEDUSA_TIMEOUT_MS = 3000

// Readiness: 200 when this server reaches Medusa, 503 when it does not. deploy/hetzner/deploy.sh asks it before
// accepting a release, and an uptime monitor can. The container's own health check stays on /robots.txt, which
// needs no Medusa: restarting the storefront would not bring Medusa back.
export default defineEventHandler(async (event) => {
    setHeader(event, "Cache-Control", "no-store")

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), MEDUSA_TIMEOUT_MS)

    try {
        const response = await fetchMedusaResponse(event, "/health", { signal: controller.signal, cookie: "", includePublishableKey: false })
        if (!response.ok) {
            throw genericError(503)
        }
        return { status: "ok" }
    } finally {
        clearTimeout(timer)
    }
})
