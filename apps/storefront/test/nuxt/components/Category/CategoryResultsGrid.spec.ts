import { mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { afterEach, describe, expect, it } from "vitest"

import type { ProductCardProduct } from "~~/shared/product-card"

import CategoryResultsGrid from "~/components/Category/CategoryResultsGrid.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

function createProduct(id: string): ProductCardProduct {
    return {
        id,
        title: `Product ${id}`,
        handle: `product-${id}`,
        image: "https://example.com/product.jpg",
        summary: "A product description.",
        rating: null,
        variants: []
    }
}

describe("CategoryResultsGrid motion", () => {
    afterEach(() => cleanupMountedWrappers())

    it("renders product results and updates when the result set changes", async () => {
        const wrapper = trackWrapper(await mountSuspended(CategoryResultsGrid, {
            props: {
                loading: false,
                errorMessage: null,
                products: [createProduct("one"), createProduct("two")],
                hasActiveFilters: false,
                retryable: true
            }
        }))

        expect(wrapper.findAll("article")).toHaveLength(2)
        expect(wrapper.text()).toContain("Product one")

        await wrapper.setProps({ products: [createProduct("three")] })
        await flushPromises()

        expect(wrapper.findAll("article")).toHaveLength(1)
        expect(wrapper.text()).toContain("Product three")
    })
})
