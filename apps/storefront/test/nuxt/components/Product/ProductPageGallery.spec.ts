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

async function swipe(wrapper: Awaited<ReturnType<typeof mountGallery>>, fromX: number, toX: number) {
    const viewport = wrapper.get(".ui-swipe-viewport")
    const init = { pointerId: 1, pointerType: "touch", button: 0, clientY: 100 }

    await viewport.trigger("pointerdown", { ...init, clientX: fromX })
    await viewport.trigger("pointermove", { ...init, clientX: toX })
    await viewport.trigger("pointerup", { ...init, clientX: toX })
}

describe("ProductPageGallery", () => {
    afterEach(() => cleanupMountedWrappers())

    it("shows the active image and selects another from its thumbnail", async () => {
        const wrapper = await mountGallery(1)

        const shown = wrapper.get(".ui-swipe-track > :not([aria-hidden]) img")
        expect(shown.attributes("alt")).toBe("Everyday Cotton Shirt, image 2 of 3")
        expect(shown.attributes("src")).toContain("product-side.jpg")

        await wrapper.findAll('ul[aria-label="Product images"] button')[2]!.trigger("click")
        expect(wrapper.emitted("select-image")?.at(-1)).toEqual([2])
    })

    it("downloads each large image once, the visible one first", async () => {
        const wrapper = await mountGallery(0)
        const large = wrapper.findAll("img:not([alt=''])")

        expect(large.map((image) => [image.attributes("loading"), image.attributes("fetchpriority")])).toEqual([
            ["eager", "high"],
            ["eager", "low"],
            ["lazy", "low"]
        ])
    })

    it("wraps around with the previous and next arrows", async () => {
        const wrapper = await mountGallery(0)

        await wrapper.get('button[aria-label="Previous image"]').trigger("click")
        expect(wrapper.emitted("select-image")?.at(-1)).toEqual([2])

        await wrapper.setProps({ activeImageIndex: 2 })
        await wrapper.get('button[aria-label="Next image"]').trigger("click")
        expect(wrapper.emitted("select-image")?.at(-1)).toEqual([0])
    })

    it("swipes between images on small screens, stopping at the ends, and shows the discount", async () => {
        const wrapper = await mountGallery(1, 25)

        await swipe(wrapper, 300, 250)
        expect(wrapper.emitted("select-image")?.at(-1)).toEqual([2])

        await swipe(wrapper, 100, 300)
        expect(wrapper.emitted("select-image")?.at(-1)).toEqual([0])

        await wrapper.setProps({ activeImageIndex: 2 })
        await swipe(wrapper, 300, 100)
        expect(wrapper.emitted("select-image")?.at(-1)).toEqual([2])

        expect(wrapper.text()).toContain("−25%")
        expect(wrapper.text()).toContain("3 / 3")
    })

    it("ignores a small movement that is not a swipe", async () => {
        const wrapper = await mountGallery(1)

        await swipe(wrapper, 300, 280)
        expect(wrapper.emitted("select-image")).toBeUndefined()
    })
})
