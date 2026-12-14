// The request's CSP nonce: created by server/plugins/csp.ts, stamped on the page's scripts by
// app/plugins/csp-nonce.server.ts.
declare module "h3" {
    interface H3EventContext {
        cspNonce?: string
    }
}

export {}
