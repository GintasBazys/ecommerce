import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"

import BaseHeaderMobileDrawer from "~/components/Header/BaseHeaderMobileDrawer.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

const drawerProps = {
    topOffset: 0,
    headerHeight: 64,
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

    it("lists each subcategory indented under its parent", async () => {
        const categories = [
            { id: "cat_shirts", handle: "shirts", name: "Shirts", parentId: null },
            { id: "cat_pants", handle: "pants", name: "Pants", parentId: null },
            { id: "cat_shorts", handle: "shorts", name: "Shorts", parentId: "cat_pants" },
            { id: "cat_tshirts", handle: "t-shirts", name: "T-shirts", parentId: "cat_shirts" }
        ]
        const wrapper = trackWrapper(await mountSuspended(BaseHeaderMobileDrawer, { props: { ...drawerProps, categories } }))

        const links = wrapper.findAll('section[aria-labelledby="mobile-navigation-categories"] a')
        expect(links.map((link) => link.text())).toEqual(["Shirts", "T-shirts", "Pants", "Shorts"])
        expect(links.map((link) => link.classes("pl-8"))).toEqual([false, true, false, true])
    })
})
