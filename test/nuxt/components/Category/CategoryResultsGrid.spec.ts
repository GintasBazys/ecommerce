import { mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { afterEach, describe, expect, it } from "vitest"

import type { CategoryProduct } from "~/types/category-listing"

import CategoryResultsGrid from "~/components/Category/CategoryResultsGrid.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

function createProduct(id: string): CategoryProduct {
    return {
        id,
        title: `Product ${id}`,
        handle: `product-${id}`,
        subtitle: null,
        description: "A product description.",
        is_giftcard: false,
        status: "published",
        thumbnail: "https://example.com/product.jpg",
        width: null,
        weight: null,
        length: null,
        height: null,
        origin_country: null,
        hs_code: null,
        mid_code: null,
        material: null,
        collection: null,
        collection_id: null,
        type: null,
        type_id: null,
        tags: [],
        images: [],
        variants: [],
        options: [],
        external_id: null,
        created_at: "2025-01-01T00:00:00.000Z",
        updated_at: "2025-01-01T00:00:00.000Z",
        deleted_at: "2025-01-01T00:00:00.000Z"
    }
}

describe("CategoryResultsGrid motion", () => {
    afterEach(() => cleanupMountedWrappers())

    it("renders product results and updates when the result set changes", async () => {
        const wrapper = trackWrapper(await mountSuspended(CategoryResultsGrid, {
            props: {
                loading: false,
                errorMessage: null,
                gridIsInitialLoading: false,
                products: [createProduct("one"), createProduct("two")],
                emptyStateText: "Try changing your filters."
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
