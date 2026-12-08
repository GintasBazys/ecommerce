import { useSession } from "h3"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { grantOrderAccess, hasOrderAccess, ORDER_ACCESS_COOKIE, ORDER_ACCESS_TTL_SECONDS } from "../../../../server/utils/order-access"

// Runs the real h3 session code against a tiny cookie jar standing in for the browser.
let jar: Record<string, string> = {}

function createEvent() {
    const cookie = Object.entries(jar)
        .map(([name, value]) => `${name}=${value}`)
        .join("; ")

    return {
        __is_event__: true,
        context: {},
        node: {
            req: { headers: { cookie } },
            res: {
                getHeader: () => undefined,
                setHeader: (_name: string, value: string | string[]) => {
                    for (const header of [value].flat()) {
                        const [pair] = header.split(";")
                        const [name, ...rest] = pair!.split("=")
                        jar[name!] = rest.join("=")
                    }
                }
            }
        }
    } as never
}

function stubSecret(secret: string) {
    vi.stubGlobal("useRuntimeConfig", () => ({ orderAccessSecret: secret }))
}

describe("order access cookie", () => {
    beforeEach(() => {
        jar = {}
        stubSecret("a-test-secret-that-is-at-least-32-characters")
        vi.stubGlobal("useSession", useSession)
        vi.stubGlobal("getCookie", (_event: unknown, name: string) => jar[name])
        vi.stubGlobal("getHeader", () => "https")
        vi.stubGlobal("getRequestURL", () => new URL("https://shop.test/"))
    })

    afterEach(() => {
        vi.useRealTimers()
    })

    it("grants access to the order it was set for, and only that order", async () => {
        await grantOrderAccess(createEvent(), "order_1")

        expect(jar[ORDER_ACCESS_COOKIE]).toBeTruthy()
        expect(await hasOrderAccess(createEvent(), "order_1")).toBe(true)
        expect(await hasOrderAccess(createEvent(), "order_2")).toBe(false)
    })

    it("keeps earlier orders when another is added", async () => {
        await grantOrderAccess(createEvent(), "order_1")
        await grantOrderAccess(createEvent(), "order_2")

        expect(await hasOrderAccess(createEvent(), "order_1")).toBe(true)
        expect(await hasOrderAccess(createEvent(), "order_2")).toBe(true)
    })

    it("keeps only the five most recently granted orders", async () => {
        for (const orderId of ["order_1", "order_2", "order_3", "order_4", "order_5", "order_6"]) {
            await grantOrderAccess(createEvent(), orderId)
        }

        expect(await hasOrderAccess(createEvent(), "order_1")).toBe(false)
        expect(await hasOrderAccess(createEvent(), "order_2")).toBe(true)
        expect(await hasOrderAccess(createEvent(), "order_6")).toBe(true)
    })

    it("does not set a cookie when checking a shopper who has none", async () => {
        expect(await hasOrderAccess(createEvent(), "order_1")).toBe(false)
        expect(jar).toEqual({})
    })

    it("rejects a cookie that was tampered with", async () => {
        await grantOrderAccess(createEvent(), "order_1")
        jar[ORDER_ACCESS_COOKIE] = `${jar[ORDER_ACCESS_COOKIE]!.slice(0, -4)}AAAA`

        expect(await hasOrderAccess(createEvent(), "order_1")).toBe(false)
    })

    it("rejects a cookie encrypted with another secret", async () => {
        await grantOrderAccess(createEvent(), "order_1")
        stubSecret("another-secret-that-is-at-least-32-characters")

        expect(await hasOrderAccess(createEvent(), "order_1")).toBe(false)
    })

    it("expires access after a day", async () => {
        vi.useFakeTimers()
        await grantOrderAccess(createEvent(), "order_1")

        vi.advanceTimersByTime(ORDER_ACCESS_TTL_SECONDS * 1000 + 1000)

        expect(await hasOrderAccess(createEvent(), "order_1")).toBe(false)
    })
})
