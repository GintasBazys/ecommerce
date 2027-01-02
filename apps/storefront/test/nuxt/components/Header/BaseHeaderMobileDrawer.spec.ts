import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"

import BaseHeaderMobileDrawer from "~/components/Header/BaseHeaderMobileDrawer.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

const drawerProps = {
    categories: [],
    locationItems: [],
    locationValue: "lt",
    selectionLoading: false,
    isSignedIn: false,
    wishlistCount: 0
}

describe("BaseHeaderMobileDrawer interactions", () => {
    afterEach(() => {
        cleanupMountedWrappers()
        document.body.style.overflow = ""
    })

    it("closes by pointer or Escape", async () => {
        const wrapper = trackWrapper(await mountSuspended(BaseHeaderMobileDrawer, { props: drawerProps }))

        await wrapper.get(".z-60").trigger("click")
        expect(wrapper.emitted("close")).toHaveLength(1)

        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
        expect(wrapper.emitted("close")).toHaveLength(2)
    })

    const categoriesSection = 'section[aria-labelledby="mobile-navigation-categories"]'

    it("lists each subcategory under its parent, open when the list is short", async () => {
        const categories = [
            { id: "cat_shirts", handle: "shirts", name: "Shirts", parentId: null },
            { id: "cat_pants", handle: "pants", name: "Pants", parentId: null },
            { id: "cat_shorts", handle: "shorts", name: "Shorts", parentId: "cat_pants" },
            { id: "cat_tshirts", handle: "t-shirts", name: "T-shirts", parentId: "cat_shirts" }
        ]
        const wrapper = trackWrapper(await mountSuspended(BaseHeaderMobileDrawer, { props: { ...drawerProps, categories } }))
        const section = wrapper.get(categoriesSection)

        const paths = (links: { attributes: (name: string) => string | undefined }[]) => links.map((link) => link.attributes("href"))
        expect(paths(section.findAll("a"))).toEqual(["/category/shirts", "/category/t-shirts", "/category/pants", "/category/shorts"])
        expect(paths(section.get('ul[aria-label="Pants"]').findAll("a"))).toEqual(["/category/shorts"])
        expect(section.findAll("button").map((button) => button.attributes("aria-expanded"))).toEqual(["true", "true"])
    })

    it("starts a long list collapsed and opens one category's subcategories with its own button", async () => {
        const categories = [
            { id: "cat_merch", handle: "merch", name: "Merch", parentId: null },
            { id: "cat_shirts", handle: "shirts", name: "Shirts", parentId: null },
            ...Array.from({ length: 12 }, (_, index) => ({ id: `cat_${index}`, handle: `shirt-${index}`, name: `Shirt ${index}`, parentId: "cat_shirts" }))
        ]
        const wrapper = trackWrapper(await mountSuspended(BaseHeaderMobileDrawer, { props: { ...drawerProps, categories } }))
        const section = wrapper.get(categoriesSection)
        const toggles = section.findAll("button")
        const subcategories = section.get<HTMLElement>('ul[aria-label="Shirts"]')

        // Only a category with subcategories has a button; the category itself stays a link.
        expect(toggles.map((button) => button.attributes("aria-label"))).toEqual(["Subcategories of Shirts"])
        expect(toggles[0]?.attributes("aria-controls")).toBe(subcategories.attributes("id"))
        expect(toggles[0]?.attributes("aria-expanded")).toBe("false")
        expect(subcategories.element.style.display).toBe("none")

        await toggles[0]?.trigger("click")
        expect(toggles[0]?.attributes("aria-expanded")).toBe("true")
        expect(subcategories.element.style.display).toBe("")
        expect(wrapper.emitted("close")).toBeUndefined()
    })
})
