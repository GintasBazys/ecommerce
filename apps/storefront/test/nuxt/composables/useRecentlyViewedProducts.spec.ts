import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { getQuery } from "h3"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { computed, defineComponent, h, ref } from "vue"

import type { ProductDTO } from "@medusajs/types"

import { useRecentlyViewedProducts } from "~/composables/product/useRecentlyViewedProducts"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

const KEY = "recently-viewed-products"
const productsEndpoint = vi.fn()
registerEndpoint("/api/products/products", (event) => {
    const ids = String(getQuery(event).ids)
    productsEndpoint(ids)
    return { products: ids.split(",").map((id) => ({ id })) }
})

function view(id: string, handle: string) {
    const Probe = defineComponent({
        setup() {
            const { recentlyViewedProducts } = useRecentlyViewedProducts({
                product: computed(() => ({ id, handle }) as ProductDTO),
                regionStoreId: ref("reg_1"),
                selectedCountryCode: ref("lt")
            })
            return () => h("p", recentlyViewedProducts.value.map((product) => product.id).join(" "))
        }
    })
    return mountSuspended(Probe)
}

const stored = () => JSON.parse(window.localStorage.getItem(KEY) ?? "[]") as string[]

describe("useRecentlyViewedProducts", () => {
    beforeEach(() => {
        window.localStorage.clear()
        productsEndpoint.mockClear()
    })

    afterEach(() => cleanupMountedWrappers())

    it("remembers a product once, whatever language it was viewed in, and never shows it on its own page", async () => {
        // A handle saved before ids were.
        window.localStorage.setItem(KEY, JSON.stringify(["medusa-mug", "prod_shorts"]))

        trackWrapper(await view("prod_mug", "medusa-mug"))
        await vi.waitFor(() => expect(stored()).toEqual(["prod_mug", "prod_shorts"]))

        const wrapper = trackWrapper(await view("prod_mug", "medusa-puodelis"))
        await vi.waitFor(() => expect(wrapper.text()).toBe("prod_shorts"))
        await vi.waitFor(() => expect(stored()).toEqual(["prod_mug", "prod_shorts"]))
        expect(productsEndpoint.mock.calls).toEqual([["prod_shorts"], ["prod_shorts"]])
    })
})
