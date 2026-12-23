import { requireSameOrigin } from "#server/utils/same-origin"

export default defineEventHandler((event) => {
    if (event.path.startsWith("/api/")) {
        requireSameOrigin(event)
    }
})
