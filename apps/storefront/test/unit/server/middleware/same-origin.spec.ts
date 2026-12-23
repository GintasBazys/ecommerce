import { getHeader, getRequestHost } from "h3"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { createH3Error } from "~~/test/utils/server-route"

describe("same-origin middleware", () => {
    let handler: (event: never) => unknown

    const send = (method: string, headers: Record<string, string>, path = "/api/account/login") =>
        () => handler({ method, path, node: { req: { headers: { host: "shop.test", ...headers } } } } as never)

    beforeEach(async () => {
        vi.stubGlobal("defineEventHandler", <T>(value: T) => value)
        vi.stubGlobal("createError", createH3Error)
        vi.stubGlobal("getHeader", getHeader)
        vi.stubGlobal("getRequestHost", getRequestHost)
        handler = (await import("../../../../server/middleware/same-origin")).default
    })

    it.each([
        ["another site", "https://evil.test"],
        ["a subdomain", "https://blog.shop.test"],
        ["another port", "https://shop.test:8443"],
        ["a sandboxed page", "null"]
    ])("refuses a change sent from %s", (_, origin) => {
        expect(send("POST", { origin })).toThrow(expect.objectContaining({ statusCode: 403 }))
        expect(send("DELETE", { origin })).toThrow(expect.objectContaining({ statusCode: 403 }))
    })

    it.each([
        ["the storefront's own pages", { origin: "https://shop.test" }],
        ["its own pages behind a proxy that replaces Host", { origin: "https://shop.test", host: "storefront:3000", "x-forwarded-host": "shop.test" }],
        // Rendering a page forwards the headers of the visit; a visitor from a search engine is "cross-site".
        ["the server while rendering a page", { "sec-fetch-site": "cross-site" }]
    ])("accepts a change sent by %s", (_, headers) => {
        expect(send("POST", headers)).not.toThrow()
    })

    it("leaves reads and paths outside the API alone", () => {
        expect(send("GET", { origin: "https://evil.test" })).not.toThrow()
        expect(send("POST", { origin: "https://evil.test" }, "/checkout")).not.toThrow()
    })
})
