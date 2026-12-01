import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"

import type { CartDTO } from "@medusajs/types"

import CartDrawer from "~/components/Cart/CartDrawer.vue"
import { useCartStore } from "~/stores/cart"
import { flushNuxtUpdates } from "~~/test/utils/async"
import { cleanupDocumentBody, cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

describe("CartDrawer interactions", () => {
    afterEach(() => {
        cleanupMountedWrappers()
        cleanupDocumentBody()
        document.body.style.overflow = ""
        document.body.style.touchAction = ""
    })

    it("opens and closes by backdrop pointer and Escape key", async () => {
        const cartStore = useCartStore()
        cartStore.cart = { id: "cart_motion", items: [] } as CartDTO
        cartStore.openCartDrawer = true

        trackWrapper(await mountSuspended(CartDrawer))
        await flushNuxtUpdates()

        const dialog = document.body.querySelector<HTMLElement>("aside[aria-labelledby]")
        const backdrop = document.body.querySelector<HTMLElement>(".z-80")

        expect(dialog).not.toBeNull()
        expect(backdrop).not.toBeNull()

        backdrop?.click()
        await flushNuxtUpdates()
        expect(cartStore.openCartDrawer).toBe(false)

        cartStore.openCartDrawer = true
        await flushNuxtUpdates()
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
        await flushNuxtUpdates()

        expect(cartStore.openCartDrawer).toBe(false)
    })
})
