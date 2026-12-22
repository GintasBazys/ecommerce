import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"

import type { PublicOrderStatus } from "~/types/order-status"

import PublicOrderStatusTracker from "~/components/Orders/PublicOrderStatusTracker.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

function order(overrides: Partial<PublicOrderStatus> = {}): PublicOrderStatus {
    return {
        id: "order_01",
        display_id: 1042,
        created_at: "2026-12-01T09:00:00.000Z",
        status: "pending",
        payment_status: "captured",
        fulfillment_status: "shipped",
        shipping_method: "Standard",
        ...overrides
    }
}

describe("PublicOrderStatusTracker", () => {
    afterEach(() => cleanupMountedWrappers())

    it("marks the steps up to the current one and points assistive tech at the current step", async () => {
        const wrapper = trackWrapper(await mountSuspended(PublicOrderStatusTracker, { props: { order: order() } }))

        expect(wrapper.find("h1").exists()).toBe(false)
        expect(wrapper.get("h2").text()).toBe("Order #1042")

        const steps = wrapper.findAll('ol[aria-label="Order progress"] > li')
        expect(steps).toHaveLength(5)
        expect(steps.map((step) => step.text().includes("(done)"))).toEqual([true, true, true, true, false])
        expect(wrapper.get('[aria-current="step"]').text()).toContain("Shipped")
        expect(wrapper.text()).not.toContain("has been canceled")
    })

    it("sends customers to their account and guests to the contact page for a return", async () => {
        const wrapper = trackWrapper(await mountSuspended(PublicOrderStatusTracker, { props: { order: order() } }))

        expect(wrapper.text()).toContain("Checked out as a guest? Contact us with your order number")
        expect(wrapper.findAll("a").map((link) => link.attributes("href"))).toEqual(["/account/orders/order_01", "/contact"])
    })

    it("shows a canceled order without progress", async () => {
        const wrapper = trackWrapper(await mountSuspended(PublicOrderStatusTracker, { props: { order: order({ status: "canceled" }) } }))

        expect(wrapper.text()).toContain("Order canceled")
        expect(wrapper.text()).toContain("This order has been canceled.")
        expect(wrapper.find('[aria-current="step"]').exists()).toBe(false)
        expect(wrapper.text()).not.toContain("(done)")
    })
})
