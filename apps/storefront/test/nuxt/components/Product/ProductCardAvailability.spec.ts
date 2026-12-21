import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"

import type { ProductCardProduct } from "~~/shared/product-card"
import type { VariantPrice } from "~~/shared/variant-price"

import ProductCard from "~/components/Product/ProductCard.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

function product(inventoryQuantity?: number): ProductCardProduct {
    return {
        id: "prod_1",
        title: "Product",
        handle: "product",
        image: null,
        summary: "",
        rating: null,
        variants: [{
            id: "variant_1",
            title: "Default variant",
            manage_inventory: inventoryQuantity !== undefined,
            inventory_quantity: inventoryQuantity,
            calculated_price: { calculated_amount: 34, currency_code: "eur" }
        }]
    }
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

describe("ProductCard pricing", () => {
    afterEach(() => cleanupMountedWrappers())

    it("shows a rounded discount badge and the original price for sale variants", async () => {
        const item = product()
        item.variants![0]!.calculated_price = {
            calculated_amount: 34,
            original_amount: 50,
            currency_code: "eur",
            calculated_price: { price_list_type: "sale" }
        } satisfies VariantPrice

        const wrapper = trackWrapper(await mountSuspended(ProductCard, { props: { product: item } }))

        expect(wrapper.text()).toContain("−32%")
        expect(wrapper.find("del").exists()).toBe(true)
        // Screen readers get both prices as text; aria-label on a plain div would be ignored.
        expect(wrapper.find(".sr-only").text()).toMatch(/^Sale price .*34.*, original price .*50/)
        expect(wrapper.find("[aria-label^='Sale price']").exists()).toBe(false)
    })

    it("rounds the discount down so a near-total saving never shows as 100%", async () => {
        const item = product()
        item.variants![0]!.calculated_price = {
            calculated_amount: 1.21,
            original_amount: 2060,
            currency_code: "eur",
            calculated_price: { price_list_type: "sale" }
        } satisfies VariantPrice

        const wrapper = trackWrapper(await mountSuspended(ProductCard, { props: { product: item } }))

        expect(wrapper.text()).toContain("−99%")
    })

    it("shows no discount badge for regular prices", async () => {
        const wrapper = trackWrapper(await mountSuspended(ProductCard, { props: { product: product() } }))

        expect(wrapper.text()).not.toContain("%")
        expect(wrapper.text()).not.toContain("Sale")
    })
})

describe("ProductCard summary", () => {
    afterEach(() => cleanupMountedWrappers())

    it("shows the summary, keeping the line's height when there is none", async () => {
        const item = { ...product(), summary: "Lightweight linen pants" }
        const wrapper = trackWrapper(await mountSuspended(ProductCard, { props: { product: item } }))
        expect(wrapper.find("[data-testid='product-card-summary']").text()).toBe("Lightweight linen pants")

        const empty = trackWrapper(await mountSuspended(ProductCard, { props: { product: product() } }))
        // The line keeps its height so prices and buttons stay aligned across a grid row.
        expect(empty.find("[data-testid='product-card-summary']").exists()).toBe(true)
    })
})
