import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"

import type { CartLineItemDTO } from "@medusajs/types"

import CheckoutOrderSummary from "~/components/Checkout/CheckoutOrderSummary.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

const lineItems = [{ id: "item_1", product_title: "Coat", variant_title: "M", quantity: 2, total: 2000, subtotal: 2000 }] as unknown as CartLineItemDTO[]

function baseProps(overrides: Record<string, unknown> = {}) {
    return {
        itemCount: 2,
        currencyCode: "eur",
        subtotal: 2000,
        discountTotal: 0,
        shippingTotal: 0,
        hasShippingMethod: false,
        taxTotal: 0,
        total: 2000,
        lineItems,
        getAmountWithTax: (item: CartLineItemDTO) => Number((item as CartLineItemDTO & { total: number }).total),
        getAmountWithoutTax: (item: CartLineItemDTO) => Number((item as CartLineItemDTO & { subtotal: number }).subtotal),
        ...overrides
    }
}

describe("CheckoutOrderSummary", () => {
    afterEach(() => cleanupMountedWrappers())

    it("lists items and says shipping is calculated later until a method is chosen", async () => {
        const wrapper = trackWrapper(await mountSuspended(CheckoutOrderSummary, { props: baseProps() }))

        expect(wrapper.get("h2").text()).toBe("Order summary")
        expect(wrapper.text()).toContain("Coat")
        expect(wrapper.text()).toContain("Calculated at the next step")
        expect(wrapper.text()).not.toContain("Discount")
    })

    it("shows the discount and the chosen shipping amount", async () => {
        const wrapper = trackWrapper(
            await mountSuspended(CheckoutOrderSummary, { props: baseProps({ discountTotal: 500, hasShippingMethod: true, shippingTotal: 450 }) })
        )

        expect(wrapper.text()).toContain("Discount")
        expect(wrapper.text()).not.toContain("Calculated at the next step")
    })

    it("collapses on mobile behind a toggle that shows the total", async () => {
        const wrapper = trackWrapper(await mountSuspended(CheckoutOrderSummary, { props: baseProps({ collapsible: true, open: false }) }))

        const toggle = wrapper.get("button[aria-expanded]")
        expect(toggle.attributes("aria-expanded")).toBe("false")
        expect(toggle.text()).toContain("Show order summary")
        expect(toggle.text()).toContain("€2,000.00")
        expect((wrapper.get(`#${toggle.attributes("aria-controls")}`).element as HTMLElement).style.display).toBe("none")

        await toggle.trigger("click")
        expect(wrapper.emitted("update:open")?.at(-1)).toEqual([true])
    })
})
