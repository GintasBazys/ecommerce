import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"

import type { ProductDTO, ProductVariantDTO } from "@medusajs/types"

import ProductPageBuyBox from "~/components/Product/ProductPageBuyBox.vue"
import { getProductOptionGroups, getProductOptions } from "~/utils/productOptions"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

const small = { id: "variant_small", title: "S", manage_inventory: true, inventory_quantity: 3, options: [{ value: "S", option_id: "opt_size" }] }
const large = { id: "variant_large", title: "L", manage_inventory: true, inventory_quantity: 0, options: [{ value: "L", option_id: "opt_size" }] }
const product = {
    id: "prod_1",
    title: "Sweatpants",
    options: [{ id: "opt_size", title: "Size", values: [{ value: "S" }, { value: "L" }] }],
    variants: [small, large]
} as unknown as ProductDTO
const variants = product.variants as ProductVariantDTO[]

function props(selected: ProductVariantDTO, inStock: boolean) {
    return {
        product,
        title: "Sweatpants",
        summary: "Soft cotton sweatpants.",
        category: { name: "Pants", to: "/category/pants" },
        rating: 4.5,
        reviewCount: 2,
        displayPrice: "€20.00",
        originalPrice: "€40.00",
        discountPercent: 50,
        isOnSale: true,
        taxLabel: "Incl. €3.47 tax",
        optionGroups: getProductOptionGroups(getProductOptions(product, variants), variants, selected),
        selectedVariant: selected,
        inStock,
        maxStock: selected.inventory_quantity ?? 0,
        adding: false,
        errorMessage: null,
        quantity: 1
    }
}

describe("ProductPageBuyBox", () => {
    afterEach(() => cleanupMountedWrappers())

    it("shows price, saving, low stock and the option picker", async () => {
        const wrapper = trackWrapper(await mountSuspended(ProductPageBuyBox, { props: props(small as ProductVariantDTO, true) }))

        expect(wrapper.get("h1").text()).toBe("Sweatpants")
        expect(wrapper.text()).toContain("€20.00")
        expect(wrapper.text()).toContain("−50%")
        expect(wrapper.text()).toContain("Only 3 left")
        expect(wrapper.text()).toContain("Size: S")
        expect(wrapper.find('a[href="#reviews"]').text()).toContain("2 reviews")

        await wrapper.get('button[aria-label="L, out of stock"]').trigger("click")
        expect(wrapper.emitted("select-option")?.at(-1)).toEqual(["opt_size", "L"])

        await wrapper.get('button[aria-label="Increase quantity"]').trigger("click")
        expect(wrapper.emitted("update:quantity")?.at(-1)).toEqual([2])
    })

    it("offers a restock alert instead of add to cart for a sold-out option", async () => {
        const wrapper = trackWrapper(await mountSuspended(ProductPageBuyBox, { props: props(large as ProductVariantDTO, false) }))

        expect(wrapper.text()).toContain("Out of stock")
        expect(wrapper.findAll("button").some((button) => button.text() === "Add to cart")).toBe(false)
        expect(wrapper.text()).toContain("Notify me")
    })
})
