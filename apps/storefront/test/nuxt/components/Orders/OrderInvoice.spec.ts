import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"

import type { InvoiceOrderDTO } from "~/types/orders"

import OrderInvoice from "~/components/Orders/OrderInvoice.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

function order(overrides: Partial<InvoiceOrderDTO> = {}): InvoiceOrderDTO {
    return {
        id: "order_01",
        display_id: 1042,
        created_at: "2026-12-01T09:00:00.000Z",
        email: "ada@example.com",
        currency_code: "eur",
        status: "pending",
        payment_status: "captured",
        fulfillment_status: "shipped",
        subtotal: 40,
        shipping_total: 5,
        discount_total: 0,
        tax_total: 9,
        total: 54,
        shipping_address: {
            first_name: "Ada",
            last_name: "Lovelace",
            address_1: "1 Main Street",
            city: "Vilnius",
            postal_code: "01100",
            country_code: "lt"
        },
        shipping_methods: [{ name: "Standard" }],
        items: [
            {
                id: "item_01",
                title: "Large",
                product_title: "Desk lamp",
                variant_title: "Black",
                thumbnail: null,
                quantity: 2,
                unit_price: 20,
                total: 40
            }
        ],
        ...overrides
    } as unknown as InvoiceOrderDTO
}

describe("OrderInvoice", () => {
    afterEach(() => cleanupMountedWrappers())

    it("lists the items, details and totals with the order actions", async () => {
        const wrapper = trackWrapper(await mountSuspended(OrderInvoice, { props: { order: order() } }))

        expect(wrapper.find("h1").exists()).toBe(false)
        expect(wrapper.text()).toContain("Shipped")
        expect(wrapper.get("#order-items-heading + ul").text()).toContain("Desk lamp")
        expect(wrapper.get("#order-items-heading + ul").text()).toContain("Black")
        expect(wrapper.get("#order-items-heading + ul").text()).toContain("2 ×")

        const details = wrapper.findAll("dt").map((term) => term.text())
        expect(details).toEqual(expect.arrayContaining(["Shipping address", "Email", "Shipping method", "Payment", "Fulfillment", "Total"]))
        expect(wrapper.text()).toContain("ada@example.com")
        expect(wrapper.text()).toContain("Paid")

        expect(wrapper.get('a[href="/api/orders/order_01/invoice"]').text()).toBe("Download invoice")
        expect(wrapper.get('a[href="/order-status/order_01"]').text()).toBe("Track order")
        expect(wrapper.get('a[href="/account/orders"]').text()).toContain("Back to orders")
    })

    it("shows an error with a way back when the order fails to load", async () => {
        const wrapper = trackWrapper(await mountSuspended(OrderInvoice, { props: { order: null, failed: true } }))

        expect(wrapper.get('[role="alert"]').text()).toContain("could not load this order")
        expect(wrapper.get('a[href="/account/orders"]').text()).toBe("Back to orders")
    })

    it("shows a loading placeholder while the order loads", async () => {
        const wrapper = trackWrapper(await mountSuspended(OrderInvoice, { props: { order: null, pending: true } }))

        expect(wrapper.get('[role="status"]').text()).toContain("Loading order")
        expect(wrapper.find("dl").exists()).toBe(false)
    })
})
