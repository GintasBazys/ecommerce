import crypto from "node:crypto"
import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

// Header the storefront's Nuxt server sends on every Medusa request. Routes guarded with
// requireStorefrontProxy only answer requests that carry it, so they can't be called straight from
// the internet: the storefront route in front of them runs its own checks first (see
// STOREFRONT_ONLY_ROUTES in src/api/middlewares.ts and src/lib/emailpass-guard.ts).
export const STOREFRONT_PROXY_SECRET_HEADER = "x-storefront-proxy-secret"

const sha256 = (value: string) => crypto.createHash("sha256").update(value).digest()

// Compares hashes so the comparison takes the same time whatever the header's length.
export const isStorefrontProxySecretValid = (received: unknown, expected: string | undefined) => {
  if (!expected || typeof received !== "string" || !received) {
    return false
  }

  return crypto.timingSafeEqual(sha256(received), sha256(expected))
}

export const requireStorefrontProxy = (req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) => {
  const expected = process.env.STOREFRONT_PROXY_SECRET?.trim()

  // Local development works without the secret; production fails closed when it is missing.
  if (!expected && process.env.NODE_ENV !== "production") {
    return next()
  }

  if (!isStorefrontProxySecretValid(req.headers[STOREFRONT_PROXY_SECRET_HEADER], expected)) {
    res.status(403).json({ type: "not_allowed", message: "Forbidden" })
    return
  }

  next()
}
