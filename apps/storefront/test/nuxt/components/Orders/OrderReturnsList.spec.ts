import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it, vi } from "vitest"

import type { OrderReturnStatus } from "~~/shared/returns"

import OrderReturnsList from "~/components/Orders/OrderReturnsList.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

const cancelEndpoint = vi.fn()
registerEndpoint("/api/orders/order_01/returns/return_01/cancel", { method: "POST", handler: () => cancelEndpoint() })

function entry(overrides: Partial<OrderReturnStatus> = {}): OrderReturnStatus {
    return {
        id: "return_01",
        display_id: 3,
        status: "requested",
        requested_at: "2026-12-01T10:00:00.000Z",
        received_at: null,
        canceled_at: null,
        label_url: null,
        label_sent_at: null,
        ship_by: null,
        declined_at: null,
        decline_reason: null,
        canceled_by_customer: false,
        items: [{ item_id: "item_01", quantity: 2, received_quantity: 0 }],
        ...overrides
    }
}

async function mountList(returns: OrderReturnStatus[]) {
    return trackWrapper(await mountSuspended(OrderReturnsList, { props: { orderId: "order_01", returns } }))
}

describe("OrderReturnsList", () => {
    afterEach(() => {
        cleanupMountedWrappers()
        cancelEndpoint.mockReset()
        vi.unstubAllGlobals()
    })

    it("explains each stage of a return", async () => {
        const wrapper = await mountList([
            entry({ id: "return_01" }),
            entry({ id: "return_02", label_url: "https://example.com/label.pdf", label_sent_at: "2026-12-02T10:00:00.000Z", ship_by: "2026-12-16T10:00:00.000Z" }),
            entry({ id: "return_03", status: "received", received_at: "2026-12-05T10:00:00.000Z" }),
            entry({ id: "return_04", status: "canceled", declined_at: "2026-12-02T10:00:00.000Z", decline_reason: "Item was worn." }),
            entry({ id: "return_05", status: "canceled", canceled_by_customer: true })
        ])
        const rows = wrapper.findAll("li").map((row) => row.text())

        expect(rows[0]).toContain("Requested")
        expect(rows[0]).toContain("2 items")
        expect(rows[1]).toContain("Label sent")
        expect(rows[1]).toContain("drop the parcel off by")
        expect(wrapper.get('a[href="https://example.com/label.pdf"]').text()).toBe("Download label")
        expect(rows[2]).toContain("Received")
        expect(rows[3]).toContain("Declined")
        expect(rows[3]).toContain("Item was worn.")
        expect(rows[4]).toContain("You canceled this request.")
        // Only before the label is sent: the parcel may be on its way after that.
        expect(wrapper.findAll("li").map((row) => row.text().includes("Cancel request"))).toEqual([true, false, false, false, false])
        expect(rows[1]).toContain("contact us")
    })

    it("cancels a request after confirmation", async () => {
        vi.stubGlobal("confirm", () => true)
        cancelEndpoint.mockReturnValue({ success: true })
        const wrapper = await mountList([entry()])

        await wrapper.get("button").trigger("click")

        await vi.waitFor(() => expect(wrapper.emitted("changed")).toHaveLength(1))
        expect(cancelEndpoint).toHaveBeenCalledTimes(1)
    })

    it("shows where the return stands now when canceling fails", async () => {
        vi.stubGlobal("confirm", () => true)
        cancelEndpoint.mockImplementation(() => {
            throw new Error("The label was sent")
        })
        const wrapper = await mountList([entry()])

        await wrapper.get("button").trigger("click")

        await vi.waitFor(() => expect(wrapper.emitted("changed")).toHaveLength(1))
    })

    it("does nothing when the customer doesn't confirm", async () => {
        vi.stubGlobal("confirm", () => false)
        const wrapper = await mountList([entry()])

        await wrapper.get("button").trigger("click")

        expect(cancelEndpoint).not.toHaveBeenCalled()
        expect(wrapper.emitted("changed")).toBeUndefined()
    })

    it("renders nothing without returns", async () => {
        const wrapper = await mountList([])
        expect(wrapper.find("section").exists()).toBe(false)
    })
})
