import { beforeEach, describe, expect, it, vi } from "vitest"

import { createH3Error, stubRouteGlobals } from "../../../utils/server-route"

const { fetchMedusaJson } = vi.hoisted(() => ({ fetchMedusaJson: vi.fn() }))

vi.mock("../../../../server/utils/medusa-proxy", () => ({ fetchMedusaJson }))

const event = { context: { params: { id: "order_01ABC" } } } as never
const DELIVERED_AT = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString()

const ORDER = {
    id: "order_01ABC",
    email: "ada@example.com",
    customer_id: "cus_01",
    status: "completed",
    cart: { id: "cart_01" },
    items: [{ id: "item_01", product_title: "Desk lamp", detail: { delivered_quantity: 2 } }],
    fulfillments: [{ delivered_at: DELIVERED_AT, items: [{ line_item_id: "item_01" }] }]
}

type MedusaCall = [unknown, string, { method: string; body?: string }?]

// Answers the Medusa calls the routes make, by path.
function medusa({
    customer = { id: "cus_01", email: "ada@example.com" } as object | null,
    order = ORDER as object,
    options = [{ id: "so_paid", amount: 5 }, { id: "so_free", amount: 0 }]
} = {}) {
    fetchMedusaJson.mockImplementation(async (_event: unknown, path: string) => {
        if (path === "/store/customers/me") {
            if (!customer) {throw createH3Error({ statusCode: 401, statusMessage: "Unauthorized" })}
            return { customer }
        }
        if (path === "/store/orders/order_01ABC/returns") {return { returns: [{ id: "return_01", status: "requested" }] }}
        if (path.endsWith("/cancel")) {return { return_id: "return_01" }}
        if (path.startsWith("/store/orders/")) {
            // Like Medusa, leaves customer_id out unless the request asks for it.
            const { customer_id, ...rest } = order as typeof ORDER
            return { order: decodeURIComponent(path).includes("+customer_id") ? { ...rest, customer_id } : rest }
        }
        if (path.startsWith("/store/return-reasons")) {return { return_reasons: [{ id: "rr_size", label: "Wrong size", value: "wrong_size" }] }}
        if (path.startsWith("/store/shipping-options")) {return { shipping_options: options }}
        if (path === "/store/returns") {return { return: { id: "ret_01", display_id: 1, status: "requested", order_id: "order_01ABC" } }}
        throw new Error(`Unexpected Medusa call ${path}`)
    })
}

function returnsCall() {
    return (fetchMedusaJson.mock.calls as MedusaCall[]).find(([, path]) => path === "/store/returns")
}

async function loadPost(body: unknown) {
    stubRouteGlobals(body)
    return (await import("../../../../server/api/orders/[id]/returns.post")).default
}

async function loadCancel() {
    stubRouteGlobals(undefined)
    return (await import("../../../../server/api/orders/[id]/returns/[returnId]/cancel.post")).default
}

async function loadGet() {
    stubRouteGlobals(undefined)
    return (await import("../../../../server/api/orders/[id]/returns.get")).default
}

const validBody = { items: [{ id: "item_01", quantity: 1, reason_id: "rr_size" }], receive_now: true, location_id: "sloc_evil" }

describe("order returns routes", () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    it("lists returnable items and reasons for the customer's own order", async () => {
        medusa()
        const handler = await loadGet()

        await expect(handler(event)).resolves.toMatchObject({
            items: [{ id: "item_01", returnable_quantity: 2 }],
            reasons: [{ id: "rr_size", label: "Wrong size" }],
            returns: [{ id: "return_01", status: "requested" }]
        })
        const orderPath = (fetchMedusaJson.mock.calls as MedusaCall[]).find(([, path]) => path.startsWith("/store/orders/order_01ABC?"))?.[1]
        expect(decodeURIComponent(orderPath ?? "")).toContain("+fulfillments.delivered_at")
    })

    it("asks a signed-out shopper to sign in", async () => {
        medusa({ customer: null })
        const handler = await loadPost(validBody)

        await expect(handler(event)).rejects.toMatchObject({ statusCode: 401 })
        expect(returnsCall()).toBeUndefined()
    })

    it("refuses another customer's order", async () => {
        medusa({ customer: { id: "cus_02", email: "someone@example.com" } })
        const handler = await loadPost(validBody)

        await expect(handler(event)).rejects.toMatchObject({ statusCode: 403 })
        expect(returnsCall()).toBeUndefined()
    })

    it("refuses a guest's order to an account registered with the same email", async () => {
        medusa({ customer: { id: "cus_02", email: ORDER.email } })
        const handler = await loadPost(validBody)

        await expect(handler(event)).rejects.toMatchObject({ statusCode: 403 })
        expect(returnsCall()).toBeUndefined()
    })

    it("refuses more than was delivered", async () => {
        medusa()
        const handler = await loadPost({ items: [{ id: "item_01", quantity: 3, reason_id: "rr_size" }] })

        await expect(handler(event)).rejects.toMatchObject({ statusCode: 400 })
        expect(returnsCall()).toBeUndefined()
    })

    it("creates the return with the cheapest return option and only the checked fields", async () => {
        medusa()
        const handler = await loadPost(validBody)

        await expect(handler(event)).resolves.toEqual({ return: { id: "ret_01", display_id: 1, status: "requested" } })
        expect(JSON.parse(returnsCall()?.[2]?.body ?? "{}")).toEqual({
            order_id: "order_01ABC",
            items: [{ id: "item_01", quantity: 1, reason_id: "rr_size" }],
            return_shipping: { option_id: "so_free" }
        })
    })

    it("says returns are unavailable when the shop has no return option", async () => {
        medusa({ options: [] })
        const handler = await loadPost(validBody)

        await expect(handler(event)).rejects.toMatchObject({ statusCode: 422 })
        expect(returnsCall()).toBeUndefined()
    })

    it("cancels a return request on the customer's own order", async () => {
        medusa()
        const handler = await loadCancel()
        const cancelEvent = { context: { params: { id: "order_01ABC", returnId: "return_01" } } } as never

        await expect(handler(cancelEvent)).resolves.toEqual({ success: true })
        expect((fetchMedusaJson.mock.calls as MedusaCall[]).some(([, path, options]) =>
            path === "/store/orders/order_01ABC/returns/return_01/cancel" && options?.method === "POST")).toBe(true)
    })

    it("refuses to cancel on someone else's order or with a bad return id", async () => {
        medusa({ customer: { id: "cus_02", email: "someone@example.com" } })
        const handler = await loadCancel()

        await expect(handler({ context: { params: { id: "order_01ABC", returnId: "return_01" } } } as never)).rejects.toMatchObject({ statusCode: 403 })
        await expect(handler({ context: { params: { id: "order_01ABC", returnId: "../evil" } } } as never)).rejects.toMatchObject({ statusCode: 400 })
        expect((fetchMedusaJson.mock.calls as MedusaCall[]).some(([, path]) => path.endsWith("/cancel"))).toBe(false)
    })
})
