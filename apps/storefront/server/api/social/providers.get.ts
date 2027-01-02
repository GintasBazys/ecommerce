import type { H3Event } from "h3"

import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import { definePublicCachedFunction } from "#server/utils/public-cache"
import { SOCIAL_PROVIDERS, type SocialProvider } from "~~/shared/social-providers"

// The social sign-ins Medusa has the keys for (apps/backend/medusa-config.ts), so no button leads to one it lacks.
const fetchProviders = definePublicCachedFunction("social-providers", async (event: H3Event): Promise<SocialProvider[]> => {
    const { providers } = await fetchMedusaJson<{ providers: { id: string }[] }>(event, "/auth/customer/providers", { method: "GET", cookie: "" })
    return SOCIAL_PROVIDERS.filter((provider) => providers.some(({ id }) => id === provider))
})

export default defineEventHandler(async (event): Promise<SocialProvider[]> => {
    setHeader(event, "Cache-Control", "no-store")

    try {
        return await fetchProviders(event)
    } catch {
        return []
    }
})
