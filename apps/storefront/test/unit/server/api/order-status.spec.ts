import { beforeEach, describe, expect, it, vi } from "vitest"

import { stubRouteGlobals } from "../../../utils/server-route"

const { fetchMedusaJson } = vi.hoisted(() => ({ fetchMedusaJson: vi.fn() }))

vi.mock("../../../../server/utils/medusa-proxy", async (importOriginal) => ({
    ...(await importOriginal<typeof import("../../../../server/utils/medusa-proxy")>()),
    fetchMedusaJson
}))

async function requestStatus(id: string) {
    return (await import("../../../../server/api/orders/status/[id]")).default({ context: { params: { id } } } as never)
}

describe("order status route", () => {
    beforeEach(() => {
        fetchMedusaJson.mockReset()
        stubRouteGlobals({})
    })

    it("returns only what the public status page shows, never who ordered", async () => {
        fetchMedusaJson.mockResolvedValue({
            order: {
                id: "order_1",
                display_id: 7,
                created_at: "2026-12-27",
                status: "pending",
                payment_status: "captured",
                fulfillment_status: "shipped",
                email: "shopper@example.test",
                shipping_address: { address_1: "Gedimino pr. 1" },
                shipping_methods: [{ name: "Courier" }]
            }
        })

        const { order } = await requestStatus("order_1")
        expect(order).toMatchObject({ id: "order_1", display_id: 7, fulfillment_status: "shipped" })
        expect(JSON.stringify(order)).not.toMatch(/shopper@example\.test|Gedimino/)
    })

    it("answers not found for an unknown order and an id that is not one", async () => {
        fetchMedusaJson.mockRejectedValue(new Error("not found"))

        await expect(requestStatus("order_2")).rejects.toMatchObject({ statusCode: 404, statusMessage: "api.orders.notFound" })
        await expect(requestStatus("../carts/cart_1")).rejects.toMatchObject({ statusMessage: "api.orders.notFound" })
        expect(fetchMedusaJson).toHaveBeenCalledTimes(1)
    })
})
