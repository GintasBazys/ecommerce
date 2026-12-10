const normalizeUrl = (value?: string) => value?.trim().replace(/^['"]+|['"]+$/g, "").replace(/\/$/, "") || ""

// The storefront origin for links in customer emails: STOREFRONT_URL, else the first STORE_CORS
// origin, else the admin config's storefrontUrl, else the local dev server.
export const getStorefrontUrl = (adminStorefrontUrl?: string) =>
  normalizeUrl(process.env.STOREFRONT_URL) ||
  normalizeUrl(process.env.STORE_CORS?.split(",")[0]) ||
  normalizeUrl(adminStorefrontUrl) ||
  "http://localhost:3000"

export { normalizeUrl }
