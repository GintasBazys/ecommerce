import { getRequestIP } from "h3"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { requireTurnstile } from "../../../../server/utils/turnstile"

function createError(input: { statusCode: number; statusMessage: string }) {
    return Object.assign(new Error(input.statusMessage), input)
}

const siteverify = vi.fn()
const event = {} as never
let runtimeConfig: { turnstileSecretKey: string; turnstileHostnames: string }
let siteUrl: string

describe("requireTurnstile", () => {
    beforeEach(() => {
        siteverify.mockReset()
        runtimeConfig = { turnstileSecretKey: "secret", turnstileHostnames: "" }
        siteUrl = "https://shop.example.com"
        vi.stubGlobal("createError", createError)
        vi.stubGlobal("useRuntimeConfig", () => runtimeConfig)
        vi.stubGlobal("getSiteConfig", () => ({ url: siteUrl }))
        vi.stubGlobal("getRequestIP", () => undefined)
        vi.stubGlobal("$fetch", siteverify)
        vi.spyOn(console, "warn").mockImplementation(() => {})
        vi.spyOn(console, "error").mockImplementation(() => {})
    })

    afterEach(() => {
        vi.unstubAllEnvs()
        vi.restoreAllMocks()
    })

    it.each([undefined, "", "   ", 42])("rejects a missing token (%s) without calling Cloudflare", async (token) => {
        await expect(requireTurnstile(event, token, "newsletter")).rejects.toMatchObject({
            statusCode: 400,
            data: { customerMessage: "api.turnstile.required", code: "verification_failed" }
        })
        expect(siteverify).not.toHaveBeenCalled()
    })

    it("rejects an oversized token without calling Cloudflare", async () => {
        await expect(requireTurnstile(event, "x".repeat(2049), "newsletter")).rejects.toMatchObject({ statusCode: 400 })
        expect(siteverify).not.toHaveBeenCalled()
    })

    it("accepts a token for the form's action issued on the site's hostname", async () => {
        siteverify.mockResolvedValue({ success: true, action: "newsletter", hostname: "shop.example.com" })

        await expect(requireTurnstile(event, " token ", "newsletter")).resolves.toBeUndefined()
        expect(siteverify.mock.calls[0]?.[1]?.body.get("response")).toBe("token")
        expect(siteverify.mock.calls[0]?.[1]?.timeout).toBeGreaterThan(0)
    })

    it("sends Cloudflare the address Caddy resolved, not one a client put in CF-Connecting-IP", async () => {
        const visitor = { path: "/api/subscribe", context: {}, node: { req: { headers: { "x-forwarded-for": "203.0.113.7", "cf-connecting-ip": "198.51.100.9" }, socket: {} } } }
        vi.stubGlobal("getRequestIP", getRequestIP)
        siteverify.mockResolvedValue({ success: true, action: "newsletter", hostname: "shop.example.com" })

        await requireTurnstile(visitor as never, "token", "newsletter")

        expect(siteverify.mock.calls[0]?.[1]?.body.get("remoteip")).toBe("203.0.113.7")
    })

    it("uses NUXT_TURNSTILE_HOSTNAMES in place of the site URL when set", async () => {
        runtimeConfig.turnstileHostnames = "www.example.com, Shop.Example.org"
        siteverify.mockResolvedValue({ success: true, action: "newsletter", hostname: "shop.example.org" })
        await expect(requireTurnstile(event, "token", "newsletter")).resolves.toBeUndefined()

        siteverify.mockResolvedValue({ success: true, action: "newsletter", hostname: "shop.example.com" })
        await expect(requireTurnstile(event, "token", "newsletter")).rejects.toMatchObject({ statusCode: 400 })
    })

    it("rejects a token issued on another hostname", async () => {
        siteverify.mockResolvedValue({ success: true, action: "newsletter", hostname: "evil.example.net" })

        await expect(requireTurnstile(event, "token", "newsletter")).rejects.toMatchObject({ statusCode: 400 })
    })

    it.each(["login", undefined])("rejects a token issued for another action (%s)", async (action) => {
        siteverify.mockResolvedValue({ success: true, action, hostname: "shop.example.com" })

        await expect(requireTurnstile(event, "token", "newsletter")).rejects.toMatchObject({ statusCode: 400 })
    })

    it("rejects a token Cloudflare does not accept", async () => {
        siteverify.mockResolvedValue({ success: false, "error-codes": ["timeout-or-duplicate"] })

        await expect(requireTurnstile(event, "token", "newsletter")).rejects.toMatchObject({ statusCode: 400 })
    })

    it("fails closed when Cloudflare cannot be reached", async () => {
        siteverify.mockRejectedValue(new Error("timeout"))

        await expect(requireTurnstile(event, "token", "newsletter")).rejects.toMatchObject({ statusCode: 502 })
    })

    it("accepts test-key tokens outside production only", async () => {
        siteverify.mockResolvedValue({ success: true, action: "test", hostname: "example.com" })
        await expect(requireTurnstile(event, "token", "newsletter")).resolves.toBeUndefined()

        vi.stubEnv("NODE_ENV", "production")
        await expect(requireTurnstile(event, "token", "newsletter")).rejects.toMatchObject({ statusCode: 400 })
    })

    it("recognizes test-key tokens marked by metadata rather than an action", async () => {
        // The shape siteverify currently returns for the dummy secret keys: no action, testing-key metadata.
        siteverify.mockResolvedValue({ success: true, hostname: "example.com", metadata: { result_with_testing_key: true } })
        await expect(requireTurnstile(event, "token", "newsletter")).resolves.toBeUndefined()

        vi.stubEnv("NODE_ENV", "production")
        await expect(requireTurnstile(event, "token", "newsletter")).rejects.toMatchObject({ statusCode: 400 })
    })

    it("refuses requests in production when no hostname is configured", async () => {
        vi.stubEnv("NODE_ENV", "production")
        siteUrl = ""

        await expect(requireTurnstile(event, "token", "newsletter")).rejects.toMatchObject({ statusCode: 500 })
        expect(siteverify).not.toHaveBeenCalled()
    })
})
