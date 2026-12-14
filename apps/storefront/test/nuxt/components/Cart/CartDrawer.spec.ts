import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it, vi } from "vitest"

import type { CartDTO } from "@medusajs/types"

import CartDrawer from "~/components/Cart/CartDrawer.vue"
import { useCartStore } from "~/stores/cart"
import { flushNuxtUpdates } from "~~/test/utils/async"
import { cleanupDocumentBody, cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

describe("CartDrawer interactions", () => {
    afterEach(() => {
        vi.useRealTimers()
        vi.restoreAllMocks()
        cleanupMountedWrappers()
        cleanupDocumentBody()
    })

    it("opens and closes by backdrop pointer and Escape key", async () => {
        const cartStore = useCartStore()
        cartStore.cart = undefined
        cartStore.openCartDrawer = true

        trackWrapper(await mountSuspended(CartDrawer))
        await flushNuxtUpdates()

        const dialog = document.body.querySelector<HTMLElement>('[role="dialog"][aria-labelledby]')
        const backdrop = dialog?.parentElement

        expect(dialog).not.toBeNull()
        expect(backdrop).toBeInstanceOf(HTMLElement)

        backdrop?.dispatchEvent(new Event("pointerdown", { bubbles: true }))
        backdrop?.dispatchEvent(new Event("pointerup", { bubbles: true }))
        await flushNuxtUpdates()
        expect(cartStore.openCartDrawer).toBe(false)

        cartStore.openCartDrawer = true
        await flushNuxtUpdates()
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
        await flushNuxtUpdates()

        expect(cartStore.openCartDrawer).toBe(false)
    })

    it("exposes the drawer as a labelled modal dialog", async () => {
        const cartStore = useCartStore()
        cartStore.cart = { id: "cart_1", currency_code: "eur", items: [{ id: "item_1", variant_id: "variant_1", product_title: "Coat", quantity: 2, unit_price: 10 }] } as CartDTO
        cartStore.openCartDrawer = true
        trackWrapper(await mountSuspended(CartDrawer))
        await flushNuxtUpdates()

        const dialog = document.body.querySelector<HTMLElement>('[role="dialog"]')!
        expect(dialog.getAttribute("aria-modal")).toBe("true")
        expect(document.getElementById(dialog.getAttribute("aria-labelledby")!)?.textContent).toContain("Cart (2)")
        expect(dialog.querySelector('a[href="/checkout"]')?.textContent?.trim()).toBe("Checkout")
        expect(dialog.querySelector('a[href="/cart"]')?.textContent?.trim()).toBe("View cart")
    })

    it("shows the subtotal with tax included, matching the line prices", async () => {
        const cartStore = useCartStore()
        cartStore.cart = {
            id: "cart_1",
            currency_code: "eur",
            subtotal: 350,
            item_total: 423.5,
            item_tax_total: 73.5,
            items: [{ id: "item_1", variant_id: "variant_1", product_title: "Coat", quantity: 1, unit_price: 350, total: 423.5, subtotal: 350 }]
        } as CartDTO
        cartStore.openCartDrawer = true
        trackWrapper(await mountSuspended(CartDrawer))
        await flushNuxtUpdates()

        const footer = document.body.querySelector<HTMLElement>('[role="dialog"] footer')!
        expect(footer.querySelector("dt")?.textContent).toBe("Subtotal")
        expect(footer.querySelector("dd")?.textContent).toBe("€423.50")
        expect(footer.textContent).toContain("Incl. €73.50 tax")
        expect(footer.textContent).not.toMatch(/\bTax\b/)
    })

    it("saves a zero-stock item's quantity automatically and reports a rejection", async () => {
        const cartStore = useCartStore()
        cartStore.cart = { id: "cart_1", items: [{ id: "item_1", variant_id: "variant_1", product_title: "Coat", quantity: 2, stocked_quantity: 0, unit_price: 10 }] } as CartDTO
        cartStore.openCartDrawer = true
        const update = vi.spyOn(cartStore, "setLineItemQuantity").mockRejectedValue(new Error("Insufficient inventory"))
        vi.spyOn(console, "error").mockImplementation(() => {})
        trackWrapper(await mountSuspended(CartDrawer))
        await flushNuxtUpdates()
        vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] })

        const increase = document.body.querySelector<HTMLButtonElement>('[aria-label="Increase quantity for Coat"]')!
        expect(increase.disabled).toBe(false)
        increase.click()
        await flushNuxtUpdates()
        expect(document.body.querySelector('a[href="/checkout"]')).toBeNull()

        await vi.advanceTimersByTimeAsync(600)
        await flushNuxtUpdates()
        expect(update).toHaveBeenCalledWith("item_1", 3)
        expect(document.body.querySelector('[role="alert"]')?.textContent).toContain("Could not update")
        expect(document.body.querySelector<HTMLInputElement>('input[aria-label="Quantity for Coat"]')!.value).toBe("2")
    })

    it("reflects an add to an existing line while preserving unrelated drafts", async () => {
        const store = useCartStore()
        const items = [
            { id: "item_1", variant_id: "variant_1", product_title: "Coat", quantity: 1, unit_price: 10 },
            { id: "item_2", variant_id: "variant_2", product_title: "Hat", quantity: 1, unit_price: 10 }
        ]
        store.cart = { id: "cart_1", items } as CartDTO
        store.openCartDrawer = true
        trackWrapper(await mountSuspended(CartDrawer))
        await flushNuxtUpdates()
        vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] })

        document.body.querySelector<HTMLButtonElement>('[aria-label="Increase quantity for Hat"]')!.click()
        registerEndpoint("/api/cart/line-items/cart_1/item_1", {
            method: "POST",
            handler: () => ({ success: true, cart: { id: "cart_1", items: [{ ...items[0], quantity: 2 }, items[1]] } })
        })
        await store.addLineItem({ id: "variant_1" }, 1)
        await flushNuxtUpdates()

        const quantity = (name: string) => document.body.querySelector<HTMLInputElement>(`input[aria-label="Quantity for ${name}"]`)!.value
        expect(quantity("Coat")).toBe("2")
        expect(quantity("Hat")).toBe("2")
    })
})
