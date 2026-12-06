import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"

import type { ProductGalleryImage } from "~/types/product"

import ProductPageGallery from "~/components/Product/ProductPageGallery.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

const images: ProductGalleryImage[] = [
    { id: "image_front", src: "https://example.com/product-front.jpg" },
    { id: "image_side", src: "https://example.com/product-side.jpg" },
    { id: "image_back", src: "https://example.com/product-back.jpg" }
]

async function mountGallery(activeImageIndex = 0, discountPercent: number | null = null) {
    return trackWrapper(await mountSuspended(ProductPageGallery, {
        props: { productTitle: "Everyday Cotton Shirt", productImages: images, activeImageIndex, discountPercent }
    }))
}

describe("ProductPageGallery", () => {
    afterEach(() => cleanupMountedWrappers())

    it("shows the active image and selects another from its thumbnail", async () => {
        const wrapper = await mountGallery(1)

        expect(wrapper.get('img[alt="Everyday Cotton Shirt, image 2 of 3"][width="1000"]').attributes("src")).toContain("product-side.jpg")

        await wrapper.findAll('ul[aria-label="Product images"] button')[2]!.trigger("click")
        expect(wrapper.emitted("select-image")?.at(-1)).toEqual([2])
    })

    it("wraps around with the previous and next arrows", async () => {
        const wrapper = await mountGallery(0)

        await wrapper.get('button[aria-label="Previous image"]').trigger("click")
        expect(wrapper.emitted("select-image")?.at(-1)).toEqual([2])

        await wrapper.setProps({ activeImageIndex: 2 })
        await wrapper.get('button[aria-label="Next image"]').trigger("click")
        expect(wrapper.emitted("select-image")?.at(-1)).toEqual([0])
    })

    it("follows the swiped image on small screens and shows the discount", async () => {
        const wrapper = await mountGallery(0, 25)
        const track = wrapper.get(".snap-x")
        Object.defineProperty(track.element, "clientWidth", { configurable: true, value: 300 })
        Object.defineProperty(track.element, "scrollLeft", { configurable: true, value: 300 })

        await track.trigger("scroll")

        expect(wrapper.emitted("select-image")?.at(-1)).toEqual([1])
        expect(wrapper.text()).toContain("−25%")
        expect(wrapper.text()).toContain("1 / 3")
    })
})
