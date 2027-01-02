import { beforeEach, describe, expect, it, vi } from "vitest"

const fetchMedusaJson = vi.fn()

vi.mock("../../../../server/utils/medusa-proxy", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../../../../server/utils/medusa-proxy")>()),
    fetchMedusaJson: (...args: unknown[]) => fetchMedusaJson(...args)
}))

describe("GET /api/social/providers", () => {
    let handler: (event: unknown) => Promise<string[]>

    beforeEach(async () => {
        vi.resetModules()
        fetchMedusaJson.mockReset()
        vi.stubGlobal("defineEventHandler", (value: unknown) => value)
        vi.stubGlobal("setHeader", vi.fn())
        handler = (await import("../../../../server/api/social/providers.get")).default as unknown as typeof handler
    })

    it("returns the social sign-ins Medusa has, and none while Medusa is down", async () => {
        fetchMedusaJson.mockResolvedValueOnce({ providers: [{ id: "facebook" }, { id: "emailpass" }, { id: "google" }] })
        expect(await handler({})).toEqual(["google", "facebook"])

        fetchMedusaJson.mockRejectedValueOnce(new Error("down"))
        expect(await handler({})).toEqual([])
    })
})
