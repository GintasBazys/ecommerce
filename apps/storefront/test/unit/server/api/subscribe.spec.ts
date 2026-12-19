import { beforeEach, describe, expect, it, vi } from "vitest"

import { stubRouteGlobals, turnstileFailure } from "../../../utils/server-route"

const { requireTurnstile, fetchRaw } = vi.hoisted(() => ({
    requireTurnstile: vi.fn(),
    fetchRaw: vi.fn()
}))

vi.mock("../../../../server/utils/turnstile", () => ({ requireTurnstile }))

const memberUrl = expect.stringMatching(/^https:\/\/us21\.api\.mailchimp\.com\/3\.0\/lists\/audience\/members\/[a-f0-9]{32}$/)

async function loadHandler(body: unknown) {
    stubRouteGlobals(body)
    vi.stubGlobal("useRuntimeConfig", () => ({ mailchimpApiKey: "key-us21", mailchimpAudienceId: "audience" }))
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

    it("subscribes a new contact straight away, without a confirmation email", async () => {
        fetchRaw.mockResolvedValueOnce({ status: 404, _data: { title: "Resource Not Found" } })
        const handler = await loadHandler({ email: " Shopper@Example.com ", turnstileToken: "token" })
        const event = {} as never

        const result = await handler(event)

        expect(requireTurnstile).toHaveBeenCalledWith(event, "token", "newsletter")
        expect(fetchRaw).toHaveBeenNthCalledWith(1, memberUrl, expect.objectContaining({ method: "GET" }))
        expect(fetchRaw).toHaveBeenNthCalledWith(
            2,
            memberUrl,
            expect.objectContaining({
                method: "PUT",
                body: { email_address: "shopper@example.com", status: "subscribed", status_if_new: "subscribed" }
            })
        )
        // Mailchimp's member record is not passed back to the browser.
        expect(result).toEqual({ status: "subscribed" })
    })

    it("tells a contact already on the list without changing it", async () => {
        fetchRaw.mockResolvedValueOnce({ status: 200, _data: { status: "subscribed" } })
        const handler = await loadHandler({ email: "shopper@example.com", turnstileToken: "token" })

        await expect(handler({} as never)).resolves.toEqual({ status: "alreadySubscribed" })
        expect(fetchRaw).toHaveBeenCalledTimes(1)
    })

    it("subscribes a contact Mailchimp still had as pending", async () => {
        fetchRaw.mockResolvedValueOnce({ status: 200, _data: { status: "pending" } })
        const handler = await loadHandler({ email: "shopper@example.com", turnstileToken: "token" })

        await expect(handler({} as never)).resolves.toEqual({ status: "subscribed" })
        expect(fetchRaw).toHaveBeenLastCalledWith(memberUrl, expect.objectContaining({ method: "PUT" }))
    })

    it("asks Mailchimp to email a rejoin link to a contact who unsubscribed", async () => {
        fetchRaw
            .mockResolvedValueOnce({ status: 200, _data: { status: "unsubscribed" } })
            .mockResolvedValueOnce({ status: 400, _data: { title: "Member In Compliance State" } })
        const handler = await loadHandler({ email: "shopper@example.com", turnstileToken: "token" })

        await expect(handler({} as never)).resolves.toEqual({ status: "rejoinEmailSent" })
        expect(fetchRaw).toHaveBeenLastCalledWith(
            memberUrl,
            expect.objectContaining({ method: "PUT", body: { email_address: "shopper@example.com", status: "pending" } })
        )
    })

    it("hides Mailchimp's error details", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {})
        fetchRaw.mockResolvedValueOnce({ status: 404, _data: {} }).mockResolvedValueOnce({ status: 400, _data: { title: "Forgotten Email Not Subscribed" } })
        const handler = await loadHandler({ email: "shopper@example.com", turnstileToken: "token" })

        await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 502, statusMessage: "api.generic" })
        expect(console.error).toHaveBeenCalledWith("Mailchimp subscription failed", { status: 400, title: "Forgotten Email Not Subscribed" })
    })
})
