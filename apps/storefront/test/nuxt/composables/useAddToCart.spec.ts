import { mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { afterEach, describe, expect, it, vi } from "vitest"
import { defineComponent, h } from "vue"

import type { ProductVariantDTO } from "@medusajs/types"

import { clearNuxtState } from "#app"
import { useAddToCart } from "~/composables/cart/useAddToCart"
import { COOKIE_CONSENT_COOKIE_KEY, useCookieConsent } from "~/composables/shared/useCookieConsent"
import { useSnackbar } from "~/composables/shared/useSnackbar"
import { useCartStore } from "~/stores/cart"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

const variant = {
    id: "variant_motion",
    title: "Medium",
    inventory_quantity: 4,
    calculated_price: { calculated_amount: 4200, currency_code: "eur" }
} as ProductVariantDTO

const AddToCartHarness = defineComponent({
    setup() {
        const { addToCart, errorMessage } = useAddToCart()

        return () => h("div", [
            h("button", { onClick: () => addToCart(variant) }, "Add to cart"),
            h("p", { role: "alert" }, errorMessage.value ?? "")
        ])
    }
})

describe("useAddToCart feedback", () => {
    afterEach(() => cleanupMountedWrappers())

    it("announces a successful add-to-cart action", async () => {
        clearNuxtState("app-snackbar")
        vi.spyOn(useCartStore(), "addLineItem").mockResolvedValue()
        const wrapper = trackWrapper(await mountSuspended(AddToCartHarness))

        await wrapper.get("button").trigger("click")
        await flushPromises()

        expect(useSnackbar().snackbar.value).toMatchObject({ visible: true, message: "Added to cart", tone: "success" })
        expect(wrapper.get('[role="alert"]').text()).toBe("")
    })

    it("keeps failure feedback distinct from success", async () => {
        clearNuxtState("app-snackbar")
        vi.spyOn(useCartStore(), "addLineItem").mockRejectedValue(new Error("Network unavailable"))
        const wrapper = trackWrapper(await mountSuspended(AddToCartHarness))

        await wrapper.get("button").trigger("click")
        await flushPromises()

        expect(wrapper.get('[role="alert"]').text()).toContain("Could not add this product to your cart")
        expect(useSnackbar().snackbar.value.visible).toBe(false)
    })

    it("shows the cart's own explanation when it refuses the add before any request", async () => {
        clearNuxtState("app-snackbar")
        const cartStore = useCartStore()
        cartStore.cart = undefined
        const wrapper = trackWrapper(await mountSuspended(AddToCartHarness))

        await wrapper.get("button").trigger("click")
        await flushPromises()

        expect(wrapper.get('[role="alert"]').text()).toBe("Cart is not ready yet. Please try again.")
    })

    it("opens the cart drawer after a successful add", async () => {
        const cartStore = useCartStore()
        cartStore.openCartDrawer = false
        vi.spyOn(cartStore, "addLineItem").mockResolvedValue()
        const wrapper = trackWrapper(await mountSuspended(AddToCartHarness))

        await wrapper.get("button").trigger("click")
        await flushPromises()

        expect(cartStore.openCartDrawer).toBe(true)
    })

    it("cancels a pending add when the caller unmounts, without any success or error feedback", async () => {
        clearNuxtState("app-snackbar")
        const cartStore = useCartStore()
        cartStore.openCartDrawer = false
        let signal: AbortSignal | undefined
        let settle!: () => void
        vi.spyOn(cartStore, "addLineItem").mockImplementation((_variant, _quantity, options) => {
            signal = options?.signal
            return new Promise<void>((resolve) => {
                settle = resolve
            })
        })
        const wrapper = trackWrapper(await mountSuspended(AddToCartHarness))

        await wrapper.get("button").trigger("click")
        wrapper.unmount()
        settle()
        await flushPromises()

        expect(signal?.aborted).toBe(true)
        expect(cartStore.openCartDrawer).toBe(false)
        expect(useSnackbar().snackbar.value.visible).toBe(false)
    })

    it("reports the add to Google Analytics once the shopper accepted analytics cookies", async () => {
        const sent: unknown[][] = []
        window.gtag = (...args: unknown[]) => sent.push(args)
        useRuntimeConfig().public.googleAnalyticsId = "G-TEST"
        useCookieConsent().accept()
        vi.spyOn(useCartStore(), "addLineItem").mockResolvedValue()

        try {
            const wrapper = trackWrapper(await mountSuspended(AddToCartHarness))
            await wrapper.get("button").trigger("click")
            await flushPromises()

            expect(sent).toEqual([
                [
                    "event",
                    "add_to_cart",
                    {
                        currency: "EUR",
                        value: 4200,
                        items: [{ item_id: "variant_motion", item_variant: "Medium", price: 4200, quantity: 1 }],
                        site_language: "en"
                    }
                ]
            ])
        } finally {
            delete window.gtag
            useRuntimeConfig().public.googleAnalyticsId = ""
            useCookie(COOKIE_CONSENT_COOKIE_KEY).value = null
        }
    })
})
