import { beforeEach, describe, expect, it, vi } from "vitest"

import { requireSameOrigin } from "../../../../server/utils/same-origin"

import { createH3Error } from "~~/test/utils/server-route"

const HOST = "shop.test"

function check(method: string, headers: Record<string, string>) {
    return () => requireSameOrigin({ method, headers: { host: HOST, ...headers } } as never)
}

describe("requireSameOrigin", () => {
    beforeEach(() => {
        vi.stubGlobal("createError", createH3Error)
        vi.stubGlobal("getHeader", (event: { headers: Record<string, string> }, name: string) => event.headers[name])
    })

    it.each([
        ["another site", "https://evil.test"],
        ["a subdomain", "https://blog.shop.test"],
        ["another port", "https://shop.test:8443"],
        ["a sandboxed page", "null"]
    ])("refuses a change sent from %s", (_, origin) => {
        expect(check("POST", { origin })).toThrow(expect.objectContaining({ statusCode: 403 }))
        expect(check("DELETE", { origin })).toThrow(expect.objectContaining({ statusCode: 403 }))
    })

    it.each([
        ["the storefront's own pages", { origin: "https://shop.test" }],
        ["its own pages behind a proxy that replaces Host", { origin: "https://shop.test", host: "storefront:3000", "x-forwarded-host": "shop.test" }],
        // Rendering a page forwards the headers of the visit; a visitor from a search engine is "cross-site".
        ["the server while rendering a page", { "sec-fetch-site": "cross-site" }]
    ])("accepts a change sent by %s", (_, headers) => {
        expect(check("POST", headers)).not.toThrow()
    })

    it("leaves reads alone", () => {
        expect(check("GET", { origin: "https://evil.test" })).not.toThrow()
    })
})
