import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it, vi } from "vitest"

import type { CartDTO } from "@medusajs/types"

import CartPage from "~/pages/cart/index.vue"
import { useCartStore } from "~/stores/cart"
import { flushNuxtUpdates } from "~~/test/utils/async"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

// Quantity changes save themselves after a short pause; the tests wait it out with fake timers.
async function waitForAutoSave(): Promise<void> {
    await vi.advanceTimersByTimeAsync(600)
    await flushNuxtUpdates()
}

async function mountCart(cart: Partial<CartDTO>) {
    const store = useCartStore()
    store.cart = { currency_code: "eur", ...cart } as CartDTO
    const wrapper = trackWrapper(await mountSuspended(CartPage))
    await flushNuxtUpdates()
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] })
    return { store, wrapper }
}

function quantityValue(wrapper: Awaited<ReturnType<typeof mountCart>>["wrapper"], title: string): string {
    return (wrapper.get(`input[aria-label="Quantity for ${title}"]`).element as HTMLInputElement).value
}

describe("cart page", () => {
    afterEach(() => {
        vi.useRealTimers()
        vi.restoreAllMocks()
        cleanupMountedWrappers()
    })

    it("renders the plain title with the item count and the summary rows", async () => {
        const { wrapper } = await mountCart({
            id: "cart_1",
            currency_code: "eur",
            items: [{ id: "item_1", variant_id: "variant_1", product_title: "Coat", quantity: 2, unit_price: 10, total: 24.2 }],
            subtotal: 20,
            original_item_total: 24.2,
            item_tax_total: 4.2,
            tax_total: 4.2,
            total: 24.2
        } as Partial<CartDTO>)

        expect(wrapper.get("h1").text()).toBe("Shopping cart (2 items)")
        expect(wrapper.text()).toContain("Calculated at checkout")
        // Amounts include tax, like the line prices: no separate Tax row, the subtotal matches the lines.
        const rows = Object.fromEntries(wrapper.findAll("#cart-summary-title ~ dl > div").map((row) => [row.get("dt").text(), row.get("dd").text()]))
        expect(rows.Subtotal).toBe("€24.20")
        expect(rows.Total).toBe("€24.20")
        expect(rows).not.toHaveProperty("Tax")
        expect(wrapper.text()).toContain("Incl. €4.20 tax")
        expect(wrapper.get('a[href="/checkout"]').text()).toBe("Checkout")
        expect(wrapper.text()).not.toContain("Update cart")
    })

    it("lists rows that add up to the total when shipping, which is left out, is discounted too", async () => {
        const { wrapper } = await mountCart({
            id: "cart_1",
            items: [{ id: "item_1", variant_id: "variant_1", product_title: "Coat", quantity: 1, unit_price: 2000 }],
            original_item_total: 2000,
            item_discount_total: 500,
            // 500 off the items and 450 off shipping.
            discount_total: 950,
            original_shipping_total: 450,
            shipping_total: 0,
            total: 1500
        } as unknown as Partial<CartDTO>)

        const rows = Object.fromEntries(wrapper.findAll("#cart-summary-title ~ dl > div").map((row) => [row.get("dt").text(), row.get("dd").text()]))
        expect(rows).toMatchObject({ Subtotal: "€2,000.00", Discount: "−€500.00", Total: "€1,500.00" })
    })

    it("saves a quantity change automatically and blocks checkout until it is saved", async () => {
        const { store, wrapper } = await mountCart({
            id: "cart_1",
            items: [{ id: "item_1", variant_id: "variant_1", product_title: "Coat", quantity: 2, stocked_quantity: 0, unit_price: 10 }],
            total: 20
        } as Partial<CartDTO>)
        const update = vi.spyOn(store, "setLineItemQuantity").mockResolvedValue()

        await wrapper.get('[aria-label="Decrease quantity for Coat"]').trigger("click")
        expect(quantityValue(wrapper, "Coat")).toBe("1")
        expect(wrapper.find('a[href="/checkout"]').exists()).toBe(false)
        expect(update).not.toHaveBeenCalled()

        await waitForAutoSave()
        expect(update).toHaveBeenCalledTimes(1)
        expect(update).toHaveBeenCalledWith("item_1", 1)
    })

    it("combines quick clicks into one save", async () => {
        const { store, wrapper } = await mountCart({
            id: "cart_1",
            items: [{ id: "item_1", variant_id: "variant_1", product_title: "Coat", quantity: 1, unit_price: 10 }],
            total: 10
        } as Partial<CartDTO>)
        const update = vi.spyOn(store, "setLineItemQuantity").mockResolvedValue()
        const increase = wrapper.get('[aria-label="Increase quantity for Coat"]')

        await increase.trigger("click")
        await increase.trigger("click")
        await increase.trigger("click")
        await waitForAutoSave()

        expect(update).toHaveBeenCalledTimes(1)
        expect(update).toHaveBeenCalledWith("item_1", 4)
    })

    it("saves a typed quantity", async () => {
        const { store, wrapper } = await mountCart({
            id: "cart_1",
            items: [{ id: "item_1", variant_id: "variant_1", product_title: "Coat", quantity: 1, unit_price: 10 }],
            total: 10
        } as Partial<CartDTO>)
        const update = vi.spyOn(store, "setLineItemQuantity").mockResolvedValue()

        await wrapper.get('input[aria-label="Quantity for Coat"]').setValue("5")
        await wrapper.get('input[aria-label="Quantity for Coat"]').trigger("change")
        await waitForAutoSave()

        expect(update).toHaveBeenCalledWith("item_1", 5)
    })

    it("rolls back a rejected quantity and keeps a line that saved", async () => {
        const items = [
            { id: "item_1", variant_id: "variant_1", product_title: "Coat", quantity: 1, unit_price: 10 },
            { id: "item_2", variant_id: "variant_2", product_title: "Hat", quantity: 1, unit_price: 10 }
        ]
        const { store, wrapper } = await mountCart({ id: "cart_1", items, total: 20 } as Partial<CartDTO>)
        vi.spyOn(console, "error").mockImplementation(() => {})
        vi.spyOn(store, "setLineItemQuantity").mockImplementation(async (lineItemId) => {
            if (lineItemId === "item_1") {
                store.cart = { ...store.cart!, items: [{ ...items[0]!, quantity: 2 }, items[1]!] } as CartDTO
            } else {
                throw new Error("Insufficient inventory")
            }
        })

        await wrapper.get('[aria-label="Increase quantity for Coat"]').trigger("click")
        await wrapper.get('[aria-label="Increase quantity for Hat"]').trigger("click")
        await waitForAutoSave()

        expect(quantityValue(wrapper, "Coat")).toBe("2")
        expect(quantityValue(wrapper, "Hat")).toBe("1")
        expect(wrapper.get('[role="alert"]').text()).toContain("Hat")
        expect(wrapper.find('a[href="/checkout"]').exists()).toBe(true)
    })

    it("saves a change made while the previous save is running", async () => {
        const item = { id: "item_1", variant_id: "variant_1", product_title: "Coat", quantity: 1, unit_price: 10 }
        const { store, wrapper } = await mountCart({ id: "cart_1", items: [item], total: 10 } as Partial<CartDTO>)
        let complete!: () => void
        const update = vi
            .spyOn(store, "setLineItemQuantity")
            .mockImplementationOnce(
                (_lineItemId, quantity) =>
                    new Promise<void>((resolve) => {
                        complete = () => {
                            store.cart = { ...store.cart!, items: [{ ...item, quantity }] } as CartDTO
                            resolve()
                        }
                    })
            )
            .mockResolvedValue()

        await wrapper.get('[aria-label="Increase quantity for Coat"]').trigger("click")
        await waitForAutoSave()
        await wrapper.get('[aria-label="Decrease quantity for Coat"]').trigger("click")
        complete()
        await flushNuxtUpdates()

        expect(quantityValue(wrapper, "Coat")).toBe("1")
        await waitForAutoSave()
        expect(update).toHaveBeenLastCalledWith("item_1", 1)
    })

    it("shows a compact empty state", async () => {
        const { wrapper } = await mountCart({ id: "cart_1", items: [] } as Partial<CartDTO>)

        expect(wrapper.get("h1").text()).toBe("Shopping cart")
        expect(wrapper.text()).toContain("Your cart is empty")
        expect(wrapper.get("a.ui-btn-accent").text()).toBe("Browse products")
    })
})
