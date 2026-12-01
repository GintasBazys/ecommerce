import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"
import { nextTick } from "vue"

import type { ProductGalleryImage } from "~/types/product"

import ProductPageGallery from "~/components/Product/ProductPageGallery.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

const images: ProductGalleryImage[] = [
    { id: "image_front", src: "https://example.com/product-front.jpg" },
    { id: "image_side", src: "https://example.com/product-side.jpg" }
]

describe("ProductPageGallery", () => {
    afterEach(() => cleanupMountedWrappers())

    it("updates the desktop image after a thumbnail is selected", async () => {
        const wrapper = trackWrapper(await mountSuspended(ProductPageGallery, {
            props: {
                productTitle: "Everyday Cotton Shirt",
                productImages: images,
                activeImage: images[0] ?? null,
                activeImageIndex: 0,
                isOnSale: false
            }
        }))

        await wrapper.findAll("button")[1]?.trigger("click")
        expect(wrapper.emitted("select-image")?.at(-1)).toEqual([1])

        await wrapper.setProps({ activeImage: images[1] ?? null, activeImageIndex: 1 })
        await nextTick()

        const desktopImage = wrapper.findAll("img").at(-1)
        expect(desktopImage?.attributes("src")).toContain("product-side.jpg")
    })

    it("keeps the mobile swipe indicator synchronized with the visible image", async () => {
        const wrapper = trackWrapper(await mountSuspended(ProductPageGallery, {
            props: {
                productTitle: "Everyday Cotton Shirt",
                productImages: images,
                activeImage: images[0] ?? null,
                activeImageIndex: 0,
                isOnSale: false
            }
        }))
        const mobileTrack = wrapper.get(".snap-x").element
        Object.defineProperty(mobileTrack, "clientWidth", { configurable: true, value: 300 })
        Object.defineProperty(mobileTrack, "scrollLeft", { configurable: true, value: 300 })

        await wrapper.get(".snap-x").trigger("scroll")

        expect(wrapper.emitted("select-image")?.at(-1)).toEqual([1])
    })
})
