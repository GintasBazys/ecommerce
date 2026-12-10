// Whether a value is an http(s) URL: the only links emailed to customers (return labels, carrier
// tracking pages).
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
