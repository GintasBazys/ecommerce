import { beforeEach, describe, expect, it, vi } from "vitest"

import { stubRouteGlobals } from "../../../utils/server-route"

const { fetchMedusaJson } = vi.hoisted(() => ({ fetchMedusaJson: vi.fn() }))

vi.mock("../../../../server/utils/medusa-proxy", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../../../../server/utils/medusa-proxy")>()),
    fetchMedusaJson
}))

const SESSION = { provider_id: "pp_stripe_stripe", data: { client_secret: "pi_1_secret_1" } }

function cart(collection?: Record<string, unknown>, email: string | null = "shopper@example.test") {
    return { cart: { id: "cart_1", email, total: 25, payment_collection: collection } }
}

async function prepare() {
    return (await import("../../../../server/api/orders/create-payment-intent")).default({} as never)
}

const changes = () => fetchMedusaJson.mock.calls.filter(([, , options]) => options.method === "POST").map(([, path]) => path)

describe("payment preparation route", () => {
    beforeEach(() => {
        fetchMedusaJson.mockReset()
        stubRouteGlobals({ cartId: "cart_1" })
        vi.stubGlobal("parseCookies", () => ({ cart_id: "cart_1" }))
        vi.stubGlobal("useRuntimeConfig", () => ({ public: { stripePublicKey: "pk_test_1" } }))
        vi.spyOn(console, "error").mockImplementation(() => {})
    })

    it("uses the cart's payment when it has one", async () => {
        fetchMedusaJson.mockResolvedValue(cart({ id: "pay_col_1", payment_sessions: [SESSION] }))

        await expect(prepare()).resolves.toEqual({ clientSecret: "pi_1_secret_1", publishableKey: "pk_test_1", total: 25 })
        expect(changes()).toEqual([])
    })

    it("creates the payment collection and session a new cart lacks", async () => {
        fetchMedusaJson
            .mockResolvedValueOnce(cart())
            .mockResolvedValueOnce({ payment_collection: { id: "pay_col_1" } })
            .mockResolvedValueOnce(cart({ id: "pay_col_1", payment_sessions: [] }))
            .mockResolvedValueOnce({})
            .mockResolvedValueOnce(cart({ id: "pay_col_1", payment_sessions: [SESSION] }))

        await expect(prepare()).resolves.toMatchObject({ clientSecret: "pi_1_secret_1" })
        expect(changes()).toEqual(["/store/payment-collections", "/store/payment-collections/pay_col_1/payment-sessions"])
    })

    it("fails when Stripe gave no client secret", async () => {
        fetchMedusaJson.mockResolvedValue(cart({ id: "pay_col_1", payment_sessions: [] }))

        await expect(prepare()).rejects.toMatchObject({ statusCode: 502, statusMessage: "api.generic" })
    })

    it("prepares no payment for a cart without an email", async () => {
        fetchMedusaJson.mockResolvedValue(cart(undefined, null))

        await expect(prepare()).rejects.toMatchObject({ statusCode: 400, statusMessage: "api.checkout.emailRequired" })
        expect(changes()).toEqual([])
    })

    it("refuses another browser's cart", async () => {
        vi.stubGlobal("parseCookies", () => ({ cart_id: "cart_other" }))

        await expect(prepare()).rejects.toMatchObject({ statusCode: 403 })
        expect(fetchMedusaJson).not.toHaveBeenCalled()
    })
})
