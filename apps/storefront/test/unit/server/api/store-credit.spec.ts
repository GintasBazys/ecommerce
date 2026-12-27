import { beforeEach, describe, expect, it, vi } from "vitest"

const { fetchMedusaJson, assertCartOwnership } = vi.hoisted(() => ({
    fetchMedusaJson: vi.fn(),
    assertCartOwnership: vi.fn((_event: unknown, id: string) => id)
}))

vi.mock("../../../../server/utils/medusa-proxy", () => ({ fetchMedusaJson }))
vi.mock("../../../../server/utils/cart", () => ({ assertCartOwnership }))

beforeEach(() => {
    fetchMedusaJson.mockReset()
    assertCartOwnership.mockClear()
    vi.stubGlobal("defineEventHandler", <T>(handler: T) => handler)
    vi.stubGlobal("createError", (data: { statusCode: number; statusMessage: string }) => Object.assign(new Error(data.statusMessage), data))
})

describe("cart store credit route", () => {
    it.each([true, false])("sets the customer's choice on their own cart (%s)", async (use) => {
        vi.stubGlobal("readBody", async () => ({ cartId: "cart_1", use }))
        const handler = (await import("../../../../server/api/cart/store-credit")).default

        await expect(handler({} as never)).resolves.toEqual({ success: true })
        expect(assertCartOwnership).toHaveBeenCalledWith({}, "cart_1")
        expect(fetchMedusaJson.mock.calls).toEqual([
            [{}, "/store/carts/cart_1/use-store-credit", { method: "POST", body: JSON.stringify({ use }) }]
        ])
    })

    it("rejects a missing cart or choice without calling Medusa", async () => {
        const handler = (await import("../../../../server/api/cart/store-credit")).default

        vi.stubGlobal("readBody", async () => ({ use: true }))
        await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 400 })
        vi.stubGlobal("readBody", async () => ({ cartId: "cart_1", use: "yes" }))
        await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 400 })
        expect(fetchMedusaJson).not.toHaveBeenCalled()
    })
})

describe("account store credit route", () => {
    it("returns the balance in the asked currency", async () => {
        vi.stubGlobal("getQuery", () => ({ currency_code: "EUR" }))
        fetchMedusaJson.mockResolvedValue({ store_credit_accounts: [{ balance: 42.5, currency_code: "eur" }] })
        const handler = (await import("../../../../server/api/account/store-credit")).default

        await expect(handler({} as never)).resolves.toEqual({ balance: 42.5, currency_code: "eur" })
        expect(fetchMedusaJson).toHaveBeenCalledWith(
            {},
            "/store/store-credit-accounts?currency_code=eur&fields=balance%2Ccurrency_code&limit=1",
            { method: "GET" }
        )
    })

    it("treats no account as no credit", async () => {
        vi.stubGlobal("getQuery", () => ({ currency_code: "usd" }))
        fetchMedusaJson.mockResolvedValue({ store_credit_accounts: [] })
        const handler = (await import("../../../../server/api/account/store-credit")).default

        await expect(handler({} as never)).resolves.toEqual({ balance: 0, currency_code: "usd" })
    })

    it("rejects a missing or malformed currency", async () => {
        vi.stubGlobal("getQuery", () => ({ currency_code: "euro" }))
        const handler = (await import("../../../../server/api/account/store-credit")).default

        await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 400 })
        expect(fetchMedusaJson).not.toHaveBeenCalled()
    })
})
