import { beforeEach, describe, expect, it, vi } from "vitest"

import { stubRouteGlobals, turnstileFailure } from "../../../utils/server-route"

const { requireTurnstile, fetchRaw } = vi.hoisted(() => ({
    requireTurnstile: vi.fn(),
    fetchRaw: vi.fn()
}))

vi.mock("../../../../server/utils/turnstile", () => ({ requireTurnstile }))

async function loadHandler(body: unknown) {
    stubRouteGlobals(body)
    vi.stubGlobal("useRuntimeConfig", () => ({ secret: { mailchimpApiKey: "key-us21", mailchimpAudienceId: "audience" } }))
    vi.stubGlobal("$fetch", { raw: fetchRaw })
    return (await import("../../../../server/api/subscribe")).default
}

describe("POST /api/subscribe", () => {
    beforeEach(() => {
        vi.clearAllMocks()
        requireTurnstile.mockResolvedValue(undefined)
        fetchRaw.mockResolvedValue({ status: 200, _data: { id: "member" } })
    })

    it("rejects an invalid email before verifying or contacting Mailchimp", async () => {
        const handler = await loadHandler({ email: "not-an-email", turnstileToken: "token" })

        await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 400 })
        expect(requireTurnstile).not.toHaveBeenCalled()
        expect(fetchRaw).not.toHaveBeenCalled()
    })

    it("contacts Mailchimp only after the Turnstile check passes", async () => {
        requireTurnstile.mockRejectedValue(turnstileFailure())
        const handler = await loadHandler({ email: "shopper@example.com", turnstileToken: "bad" })

        await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 400 })
        expect(fetchRaw).not.toHaveBeenCalled()
    })

    it("adds new contacts as pending so Mailchimp asks them to confirm", async () => {
        const handler = await loadHandler({ email: " Shopper@Example.com ", turnstileToken: "token" })
        const event = {} as never

        const result = await handler(event)

        expect(requireTurnstile).toHaveBeenCalledWith(event, "token", "newsletter")
        expect(fetchRaw).toHaveBeenCalledWith(
            expect.stringMatching(/^https:\/\/us21\.api\.mailchimp\.com\/3\.0\/lists\/audience\/members\/[a-f0-9]{32}$/),
            expect.objectContaining({
                method: "PUT",
                body: { email_address: "shopper@example.com", status_if_new: "pending" }
            })
        )
        // Mailchimp's member record is not passed back to the browser.
        expect(result).toEqual({ success: true, message: expect.any(String) })
    })

    it("hides Mailchimp's error details", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {})
        fetchRaw.mockResolvedValue({ status: 400, _data: { title: "Forgotten Email Not Subscribed" } })
        const handler = await loadHandler({ email: "shopper@example.com", turnstileToken: "token" })

        await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 502, statusMessage: "Something went wrong. Please try again." })
        expect(console.error).toHaveBeenCalledWith("Mailchimp subscription failed", { status: 400, title: "Forgotten Email Not Subscribed" })
    })
})
