import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"

import type { ProductVariantDTO } from "@medusajs/types"

import ProductPagePurchase from "~/components/Product/ProductPagePurchase.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

describe("ProductPagePurchase", () => {
    afterEach(() => cleanupMountedWrappers())

    it("allows selection of sold-out variants without enabling purchase", async () => {
        const soldOut = { id: "variant_sold", title: "Large", inventory_quantity: 0 } as ProductVariantDTO
        const available = { id: "variant_available", title: "Small", inventory_quantity: 4 } as ProductVariantDTO
        const wrapper = trackWrapper(await mountSuspended(ProductPagePurchase, {
            props: {
                variants: [available, soldOut], selectedVariantId: available.id, selectedVariantTitle: available.title,
                productFacts: [], selectedVariant: available, inStock: true, quantity: 1, maxStock: 4, adding: false
            }
        }))
        const option = wrapper.get('[aria-label="Large, unavailable"]')
        expect(option.attributes("disabled")).toBeUndefined()
        await option.trigger("click")
        expect(wrapper.emitted("select-variant")?.at(-1)).toEqual([soldOut.id])
        await wrapper.setProps({ selectedVariantId: soldOut.id, selectedVariantTitle: soldOut.title, selectedVariant: soldOut, inStock: false })
        expect(wrapper.findAll("button").some((button) => button.text() === "Add to cart")).toBe(false)
        expect(wrapper.text()).toContain("Notify me")
    })
})
