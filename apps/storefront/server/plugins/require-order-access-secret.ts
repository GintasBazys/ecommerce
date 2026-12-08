// The order-access cookie (server/utils/order-access.ts) is encrypted with NUXT_ORDER_ACCESS_SECRET.
// In production a missing or short secret stops the server at startup instead of silently falling
// back to a key that changes on every restart. h3 sessions need at least 32 characters.
export default defineNitroPlugin(() => {
    if (import.meta.dev || import.meta.prerender || process.env.NODE_ENV !== "production") {
        return
    }

    if (useRuntimeConfig().orderAccessSecret.length < 32) {
        throw new Error("NUXT_ORDER_ACCESS_SECRET must be set to at least 32 characters (openssl rand -hex 32).")
    }
})
