import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"

import type { ProductDTO } from "@medusajs/types"

import ProductCard from "~/components/Product/ProductCard.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

function product(inventoryQuantity?: number): ProductDTO {
    return {
        id: "prod_1",
        title: "Product",
        handle: "product",
        variants: [{
            id: "variant_1",
            title: "Default variant",
            manage_inventory: inventoryQuantity !== undefined,
            inventory_quantity: inventoryQuantity,
            calculated_price: { calculated_amount: 34, currency_code: "eur" }
        }]
    } as unknown as ProductDTO
}

describe("ProductCard availability", () => {
    afterEach(() => cleanupMountedWrappers())

    it("shows an untracked variant without a quantity as available", async () => {
        const wrapper = trackWrapper(await mountSuspended(ProductCard, { props: { product: product() } }))
        expect(wrapper.text()).toContain("Available to order")
        const button = wrapper.findAll("button").find((item) => item.text().includes("Add to cart"))
        expect(button).toBeDefined()
        expect(button?.attributes("disabled")).toBeUndefined()
    })

    it("does not promise immediate shipping for a zero-stock backorder", async () => {
        const item = product(0)
        item.variants![0]!.allow_backorder = true
        const wrapper = trackWrapper(await mountSuspended(ProductCard, { props: { product: item } }))
        expect(wrapper.text()).toContain("Available to order")
        expect(wrapper.text()).not.toContain("Ready to ship")
        expect(wrapper.findAll("button").find((button) => button.text().includes("Add to cart"))?.attributes("disabled")).toBeUndefined()
    })

    it("keeps a zero-stock variant unavailable", async () => {
        const wrapper = trackWrapper(await mountSuspended(ProductCard, { props: { product: product(0) } }))
        expect(wrapper.text()).toContain("Currently unavailable")
        expect(wrapper.text()).toContain("Unavailable")
    })

    it("does not treat a managed variant with unknown inventory as available", async () => {
        const item = product()
        item.variants![0]!.manage_inventory = true
        const wrapper = trackWrapper(await mountSuspended(ProductCard, { props: { product: item } }))
        expect(wrapper.text()).toContain("Currently unavailable")
    })
})
