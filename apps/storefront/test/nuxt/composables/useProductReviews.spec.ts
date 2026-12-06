import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { getQuery } from "h3"
import { afterEach, describe, expect, it, vi } from "vitest"
import { computed, defineComponent, h } from "vue"

import type { ProductDTO } from "@medusajs/types"

import { useProductReviews } from "~/composables/product/useProductReviews"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

registerEndpoint("/api/reviews/list-reviews", {
    method: "GET",
    handler: (event) =>
        getQuery(event).product_id === "prod_reviewed"
            ? { reviews: [{ id: "r1", rating: 5, title: "", first_name: "Sam", last_name: "Lee", content: "Great", created_at: "2026-01-01" }], count: 7, average_rating: 4.6 }
            : { reviews: [], count: 0, average_rating: 0 }
})

function mountWith(productId: string) {
    const Probe = defineComponent({
        async setup() {
            const state = useProductReviews({
                product: computed(() => ({ id: productId }) as ProductDTO),
                // Cached metadata that disagrees with the real reviews.
                productMetadata: computed(() => ({ averageRating: "4" }))
            })
            return () => h("p", `${state.displayedReviewAverage.value ?? "none"}|${state.displayedReviewCount.value}|${state.reviews.value.length}`)
        }
    })
    return mountSuspended(Probe)
}

describe("useProductReviews", () => {
    afterEach(() => cleanupMountedWrappers())

    it("uses the API's totals across all reviews, not only the loaded page", async () => {
        const wrapper = trackWrapper(await mountWith("prod_reviewed"))
        await vi.waitFor(() => expect(wrapper.text()).toBe("4.6|7|1"))
    })

    it("ignores the cached metadata rating once the product has no reviews", async () => {
        const wrapper = trackWrapper(await mountWith("prod_unreviewed"))
        await vi.waitFor(() => expect(wrapper.text()).toBe("none|0|0"))
    })
})
