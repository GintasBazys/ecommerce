import { beforeEach, describe, expect, it, vi } from "vitest"

import { requireTurnstile } from "../../../../server/utils/turnstile"

function createError(input: { statusCode: number; statusMessage: string }) {
    return Object.assign(new Error(input.statusMessage), input)
}

const siteverify = vi.fn()
const event = {} as never

describe("requireTurnstile", () => {
    beforeEach(() => {
        siteverify.mockReset()
        vi.stubGlobal("createError", createError)
        vi.stubGlobal("useRuntimeConfig", () => ({ turnstileSecretKey: "secret" }))
        vi.stubGlobal("getHeader", () => undefined)
        vi.stubGlobal("getRequestIP", () => undefined)
        vi.stubGlobal("$fetch", siteverify)
    })

    it.each([undefined, "", "   ", 42])("rejects a missing token (%s) without calling Cloudflare", async (token) => {
        await expect(requireTurnstile(event, token, "newsletter")).rejects.toMatchObject({
            statusCode: 400,
            statusMessage: "Security verification is required"
        })
        expect(siteverify).not.toHaveBeenCalled()
    })

    it.each(["newsletter", "test", undefined])("accepts a valid token for the form's action or the test action (%s)", async (action) => {
        siteverify.mockResolvedValue({ success: true, action })

        await expect(requireTurnstile(event, " token ", "newsletter")).resolves.toBeUndefined()
        expect(siteverify.mock.calls[0]?.[1]?.body.get("response")).toBe("token")
    })

    it("rejects a token issued for another form", async () => {
        siteverify.mockResolvedValue({ success: true, action: "login" })

        await expect(requireTurnstile(event, "token", "newsletter")).rejects.toMatchObject({ statusCode: 400 })
    })

    it("rejects a token Cloudflare does not accept", async () => {
        siteverify.mockResolvedValue({ success: false })

        await expect(requireTurnstile(event, "token", "newsletter")).rejects.toMatchObject({ statusCode: 400 })
    })
})
