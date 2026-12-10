const normalizeUrl = (value?: string) => value?.trim().replace(/^['"]+|['"]+$/g, "").replace(/\/$/, "") || ""

// The storefront origin set in the environment: STOREFRONT_URL, else the first STORE_CORS origin, else
// an empty string. Jobs that must not email local links (back-in-stock) use this directly.
export const getConfiguredStorefrontUrl = () =>
  normalizeUrl(process.env.STOREFRONT_URL) || normalizeUrl(process.env.STORE_CORS?.split(",")[0])

// The storefront origin for links in customer emails: the configured one, else the admin config's
// storefrontUrl, else the local dev server.
export const getStorefrontUrl = (adminStorefrontUrl?: string) =>
  getConfiguredStorefrontUrl() || normalizeUrl(adminStorefrontUrl) || "http://localhost:3000"

export { normalizeUrl }
