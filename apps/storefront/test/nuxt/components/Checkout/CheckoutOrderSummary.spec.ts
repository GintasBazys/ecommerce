import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"

import type { CheckoutCart } from "~/types/checkout"

import CheckoutOrderSummary from "~/components/Checkout/CheckoutOrderSummary.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

const items = [{ id: "item_1", product_title: "Coat", variant_title: "M", quantity: 2, total: 2000, subtotal: 2000 }]

function baseProps(cartOverrides: Record<string, unknown> = {}, props: Record<string, unknown> = {}) {
    const cart = {
        id: "cart_1",
        currency_code: "eur",
        subtotal: 1650,
        original_item_total: 2000,
        discount_total: 0,
        shipping_total: 0,
        shipping_methods: [],
        tax_total: 0,
        total: 2000,
        items,
        ...cartOverrides
    } as unknown as CheckoutCart

    return { cart, ...props }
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
            await mountSuspended(CheckoutOrderSummary, { props: baseProps({ discount_total: 500, shipping_methods: [{ shipping_option_id: "so_1" }], shipping_total: 450 }) })
        )

        expect(wrapper.text()).toContain("Discount")
        expect(wrapper.text()).not.toContain("Calculated at the next step")
    })

    it("shows amounts with tax included, like the line prices", async () => {
        const wrapper = trackWrapper(await mountSuspended(CheckoutOrderSummary, { props: baseProps({ tax_total: 350 }) }))

        const rows = Object.fromEntries(wrapper.findAll("dl > div").map((row) => [row.get("dt").text(), row.get("dd").text()]))
        expect(rows.Subtotal).toBe("€2,000.00")
        expect(rows.Total).toBe("€2,000.00")
        expect(rows).not.toHaveProperty("Tax")
        expect(wrapper.text()).toContain("Incl. €350.00 tax")
    })

    it("offers promo code and gift card fields for shoppers who skip the cart page", async () => {
        const wrapper = trackWrapper(await mountSuspended(CheckoutOrderSummary, { props: baseProps({}, { disabled: true }) }))

        const summaries = wrapper.findAll("details > summary").map((summary) => summary.text())
        expect(summaries).toEqual(["Promo code", "Gift card"])
        expect(wrapper.findAll('form button[type="submit"]').every((button) => button.attributes("disabled") !== undefined)).toBe(true)
    })

    it("collapses on mobile behind a toggle that shows the total", async () => {
        const wrapper = trackWrapper(await mountSuspended(CheckoutOrderSummary, { props: baseProps({}, { collapsible: true }) }))

        const toggle = wrapper.get("button[aria-expanded]")
        expect(toggle.attributes("aria-expanded")).toBe("false")
        expect(toggle.text()).toContain("Show order summary")
        expect(toggle.text()).toContain("€2,000.00")
        const panel = wrapper.get(`#${toggle.attributes("aria-controls")}`).element as HTMLElement
        expect(panel.style.display).toBe("none")

        await toggle.trigger("click")
        expect(toggle.attributes("aria-expanded")).toBe("true")
        expect(toggle.text()).toContain("Hide order summary")
        expect(panel.style.display).toBe("")
    })
})
