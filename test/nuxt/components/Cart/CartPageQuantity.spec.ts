import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it, vi } from "vitest"

import type { CartDTO } from "@medusajs/types"

import CartPage from "~/pages/cart/index.vue"
import { useCartStore } from "~/stores/cart"
import { flushNuxtUpdates } from "~~/test/utils/async"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

describe("cart page quantity", () => {
    afterEach(() => cleanupMountedWrappers())

    it("allows reducing and saving an item whose stocked quantity is zero", async () => {
        const store = useCartStore()
        store.cart = { id: "cart_1", items: [{ id: "item_1", variant_id: "variant_1", product_title: "Coat", quantity: 2, stocked_quantity: 0, unit_price: 10 }] } as CartDTO
        const update = vi.spyOn(store, "updateLineItem").mockResolvedValue()
        const wrapper = trackWrapper(await mountSuspended(CartPage))
        await flushNuxtUpdates()

        await wrapper.get('[aria-label="Decrease quantity for Coat"]').trigger("click")
        await wrapper.findAll("button").find((button) => button.text().includes("Update cart"))!.trigger("click")
        await flushNuxtUpdates()
        expect(update).toHaveBeenCalledWith({ id: "variant_1" }, 1, true)
    })

    it("preserves a failed draft when another line saves successfully", async () => {
        const store = useCartStore()
        const items = [
            { id: "item_1", variant_id: "variant_1", product_title: "Coat", quantity: 1, unit_price: 10 },
            { id: "item_2", variant_id: "variant_2", product_title: "Hat", quantity: 1, unit_price: 10 }
        ]
        store.cart = { id: "cart_1", items, total: 20, currency_code: "eur" } as CartDTO
        vi.spyOn(console, "error").mockImplementation(() => {})
        const update = vi.spyOn(store, "updateLineItem").mockImplementation(async (variant) => {
            if (variant.id === "variant_1") {
                store.cart = { ...store.cart!, items: [{ ...items[0]!, quantity: 2 }, items[1]!] } as CartDTO
            } else {
                throw new Error("Insufficient inventory")
            }
        })
        const wrapper = trackWrapper(await mountSuspended(CartPage))
        await flushNuxtUpdates()
        await wrapper.get('[aria-label="Increase quantity for Coat"]').trigger("click")
        await wrapper.get('[aria-label="Increase quantity for Hat"]').trigger("click")
        await wrapper.findAll("button").find((button) => button.text().includes("Update cart"))!.trigger("click")
        await flushNuxtUpdates()

        expect(update).toHaveBeenCalledTimes(2)
        expect((wrapper.get('[aria-label="Quantity for Coat"]').element as HTMLInputElement).value).toBe("2")
        expect((wrapper.get('[aria-label="Quantity for Hat"]').element as HTMLInputElement).value).toBe("2")
        expect(wrapper.text()).toContain("unsaved quantity changes")
        expect(wrapper.get('[role="alert"]').text()).toContain("Hat")
        expect(wrapper.findComponent({ name: "CartSummary" }).props("isCheckoutDisabled")).toBe(true)
    })

    it("preserves a change back to the original quantity while a save is pending", async () => {
        const store = useCartStore()
        const item = { id: "item_1", variant_id: "variant_1", product_title: "Coat", quantity: 1, unit_price: 10 }
        store.cart = { id: "cart_1", items: [item], total: 10, currency_code: "eur" } as CartDTO
        let complete!: () => void
        vi.spyOn(store, "updateLineItem").mockImplementation(() => new Promise<void>((resolve) => {
            complete = () => {
                store.cart = { ...store.cart!, items: [{ ...item, quantity: 2 }] } as CartDTO
                resolve()
            }
        }))
        const wrapper = trackWrapper(await mountSuspended(CartPage))
        await flushNuxtUpdates()
        await wrapper.get('[aria-label="Increase quantity for Coat"]').trigger("click")
        await wrapper.findAll("button").find((button) => button.text().includes("Update cart"))!.trigger("click")
        await wrapper.get('[aria-label="Decrease quantity for Coat"]').trigger("click")
        expect(wrapper.findComponent({ name: "CartSummary" }).props("isCheckoutDisabled")).toBe(true)
        complete()
        await flushNuxtUpdates()

        expect((wrapper.get('[aria-label="Quantity for Coat"]').element as HTMLInputElement).value).toBe("1")
        expect(wrapper.text()).toContain("unsaved quantity changes")
    })
})
