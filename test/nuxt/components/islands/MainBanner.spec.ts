import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"

import MainBanner from "~/components/islands/MainBanner.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

describe("MainBanner", () => {
    afterEach(() => cleanupMountedWrappers())

    it("renders the original apparel artwork and updated hero copy", async () => {
        const wrapper = trackWrapper(await mountSuspended(MainBanner, { route: "/" }))

        expect(wrapper.get(".home-hero__image").attributes("alt")).toBe("A tailored jacket displayed on a hanger in a warm studio")
        expect(wrapper.get("h1").text()).toContain("Everyday essentials,")
        expect(wrapper.get("h1").text()).toContain("considered")
    })
})
