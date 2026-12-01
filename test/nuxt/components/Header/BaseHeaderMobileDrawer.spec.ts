import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"

import BaseHeaderMobileDrawer from "~/components/Header/BaseHeaderMobileDrawer.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

const drawerProps = {
    open: true,
    topOffset: 0,
    headerHeight: 64,
    categories: [],
    locationItems: [],
    locationValue: "lt",
    languageItems: [],
    languageValue: "en",
    languageLabel: "Language",
    selectionLoading: false,
    languageSelectionLoading: false,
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
})
