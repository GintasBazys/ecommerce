import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"

import type { Review } from "~/types/interfaces"

import ProductPageReviews from "~/components/Product/ProductPageReviews.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

const reviews: Review[] = [
    { id: "r1", rating: 5, title: "Great fit", first_name: "Sam", last_name: "Lee", content: "Comfortable all day.", created_at: "2026-01-02" },
    { id: "r2", rating: 4, title: "", first_name: "Ana", last_name: "Kim", content: "Good value.", created_at: "2026-01-03" }
]

describe("ProductPageReviews", () => {
    afterEach(() => cleanupMountedWrappers())

    it("summarises the rating with a breakdown when every review is loaded", async () => {
        const wrapper = trackWrapper(await mountSuspended(ProductPageReviews, { props: { reviews, averageRating: 4.5, reviewCount: 2, canWrite: true } }))

        expect(wrapper.text()).toContain("4.5")
        expect(wrapper.text()).toContain("2 reviews")
        expect(wrapper.findAll('[aria-label="Rating breakdown"] li')).toHaveLength(5)
        expect(wrapper.text()).toContain("Sam L")

        await wrapper.get("button").trigger("click")
        expect(wrapper.emitted("open-review")).toHaveLength(1)
    })

    it("skips the breakdown for a partial list and asks guests to sign in", async () => {
        const wrapper = trackWrapper(await mountSuspended(ProductPageReviews, { props: { reviews, averageRating: 4.2, reviewCount: 30, canWrite: false } }))

        expect(wrapper.find('[aria-label="Rating breakdown"]').exists()).toBe(false)
        expect(wrapper.text()).toContain("Sign in to write a review.")
    })
})
