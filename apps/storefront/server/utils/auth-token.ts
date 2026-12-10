// Whether a Medusa auth token already belongs to a customer (its actor_id is set). Tokens come straight
// from Medusa and are only read to choose an error message, never trusted for access.
export function tokenHasCustomer(token: string): boolean {
    try {
        const payload = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8")) as { actor_id?: unknown }
        return typeof payload.actor_id === "string" && payload.actor_id.length > 0
    } catch {
        return false
    }
}
