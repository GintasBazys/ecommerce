import type { H3Event } from "h3"

// True when the shopper reached the site over HTTPS, including behind a TLS-terminating proxy
// (Caddy, a load balancer) that forwards plain HTTP with `x-forwarded-proto`. Decides whether
// cookies get the `Secure` flag.
export function isSecureRequest(event: H3Event): boolean {
    const forwardedProto = getHeader(event, "x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase()
    const protocol = forwardedProto || getRequestURL(event).protocol.replace(":", "")

    return protocol === "https"
}
