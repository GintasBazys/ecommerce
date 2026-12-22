import { beforeEach, describe, expect, it, vi } from "vitest"

import { createH3Error, stubRouteGlobals } from "../../../utils/server-route"

const { fetchMedusaJson, hasOrderAccess } = vi.hoisted(() => ({ fetchMedusaJson: vi.fn(), hasOrderAccess: vi.fn() }))

vi.mock("../../../../server/utils/medusa-proxy", () => ({ fetchMedusaJson }))
vi.mock("../../../../server/utils/order-access", () => ({ hasOrderAccess }))

const event = { context: { params: { id: "order_01ABC" } } } as never
const ORDER = { id: "order_01ABC", email: "ada@example.com" }

function medusa(customer: { id: string; email: string } | null) {
    fetchMedusaJson.mockImplementation(async (_event: unknown, path: string) => {
        if (path === "/store/customers/me") {
            if (!customer) {throw createH3Error({ statusCode: 401, statusMessage: "Unauthorized" })}
            return { customer }
        }
        // Like Medusa, leaves customer_id out unless the request asks for it.
        return { order: decodeURIComponent(path).includes("+customer_id") ? { ...ORDER, customer_id: "cus_01" } : ORDER }
    })
}

async function loadOrder() {
    stubRouteGlobals(undefined)
    return (await import("../../../../server/api/orders/[id]")).default
}

describe("order details route", () => {
    beforeEach(() => {
        vi.clearAllMocks()
        hasOrderAccess.mockResolvedValue(false)
    })

    it("shows an order to the customer who placed it", async () => {
        medusa({ id: "cus_01", email: ORDER.email })
        await expect((await loadOrder())(event)).resolves.toMatchObject({ order: { id: ORDER.id } })
    })

    it("refuses another account, even one with the order's email", async () => {
        medusa({ id: "cus_02", email: ORDER.email })
        await expect((await loadOrder())(event)).rejects.toMatchObject({ statusCode: 403 })
    })

    it("shows a guest the order their access cookie names", async () => {
        medusa(null)
        hasOrderAccess.mockResolvedValue(true)
        await expect((await loadOrder())(event)).resolves.toMatchObject({ order: { id: ORDER.id } })
    })
})
