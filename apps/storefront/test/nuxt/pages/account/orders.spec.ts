import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it, vi } from "vitest"

import OrdersPage from "~/pages/account/orders/index.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

const ordersEndpoint = vi.fn()

registerEndpoint("/api/orders/orders", { method: "GET", handler: () => ordersEndpoint() })

const ORDERS = [
    {
        id: "order_02",
        display_id: 1043,
        created_at: "2026-12-02T09:00:00.000Z",
        currency_code: "eur",
        total: 54,
        status: "pending",
        payment_status: "captured",
        fulfillment_status: "shipped",
        items: [{ id: "item_1", quantity: 2 }, { id: "item_2", quantity: 1 }]
    },
    {
        id: "order_01",
        display_id: 1042,
        created_at: "2026-12-01T09:00:00.000Z",
        currency_code: "eur",
        // Refunded: Medusa records that as a credit line, which brings the total to zero.
        total: 0,
        credit_lines: [{ reference: "payment_collection", amount: 20 }],
        status: "canceled",
        payment_status: "canceled",
        fulfillment_status: "canceled",
        items: [{ id: "item_3", quantity: 1 }]
    }
]

describe("account orders page", () => {
    afterEach(() => cleanupMountedWrappers())

    it("lists orders in a table with status badges and links to each order", async () => {
        ordersEndpoint.mockReturnValue({ orders: ORDERS, total: 2 })
        const wrapper = trackWrapper(await mountSuspended(OrdersPage))

        const headers = wrapper.findAll("thead th").map((cell) => cell.text())
        expect(headers).toEqual(["Order", "Date", "Status", "Items", "Total", "Actions"])

        const rows = wrapper.findAll("tbody tr")
        expect(rows).toHaveLength(2)
        expect(rows[0]?.text()).toContain("#1043")
        expect(rows[0]?.text()).toContain("Shipped")
        expect(rows[0]?.findAll("td")[2]?.text()).toBe("3")
        expect(rows.map((row) => row.findAll("td")[3]?.text())).toEqual(["€54.00", "€20.00"])
        expect(rows[1]?.get("span.bg-danger-50").text()).toBe("Canceled")
        expect(rows[0]?.get('a[href="/account/orders/order_02"]').attributes("aria-label")).toBe("View order #1043")

        // The stacked mobile list links to the same orders.
        expect(wrapper.findAll('ul a[href^="/account/orders/"]')).toHaveLength(2)
        expect(wrapper.text()).toContain("2 orders")
        expect(wrapper.find('nav[aria-label="Order pages"]').exists()).toBe(false)
    })

    it("offers pagination when there are more orders than fit on a page", async () => {
        ordersEndpoint.mockReturnValue({ orders: ORDERS, total: 25 })
        const wrapper = trackWrapper(await mountSuspended(OrdersPage))

        const pagination = wrapper.get('nav[aria-label="Order pages"]')
        expect(pagination.get('[aria-current="page"]').text()).toBe("1")
        expect(pagination.findAll("button").map((button) => button.text())).toEqual(["2", "3", "Next→"])
    })

    it("links to shopping when there are no orders", async () => {
        ordersEndpoint.mockReturnValue({ orders: [], total: 0 })
        const wrapper = trackWrapper(await mountSuspended(OrdersPage))

        expect(wrapper.find("table").exists()).toBe(false)
        expect(wrapper.get("#no-orders-title").text()).toBe("No orders yet")
        expect(wrapper.get("a.ui-btn-accent").text()).toBe("Start shopping")
    })
})
