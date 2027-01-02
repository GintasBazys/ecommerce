// Whether a value is an http(s) URL: the only links to other sites that customers are given, in emails (return labels,
// carrier tracking pages) and on the storefront (shop-link.ts).
export function isHttpUrl(value: unknown): value is string {
  if (typeof value !== "string") {
    return false
  }
  try {
    const url = new URL(value)
    return url.protocol === "https:" || url.protocol === "http:"
  } catch {
    return false
  }
}
