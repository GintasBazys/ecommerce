import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"

import MainBanner from "~/components/islands/MainBanner.vue"
import NuxtImage from "~/components/Shared/NuxtImage.vue"
import { ALL_PRODUCTS_URL_HANDLE } from "~/utils/consts"
import { localizePath } from "~/utils/locale"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

describe("MainBanner", () => {
    afterEach(() => cleanupMountedWrappers())

    it("renders the local lifestyle image, clear hero copy, and existing localized destinations", async () => {
        const wrapper = trackWrapper(await mountSuspended(MainBanner, { route: "/" }))
        const image = wrapper.findComponent(NuxtImage)

        expect(image.props("src")).toBe("/images/homepage-winter-lifestyle.webp")
        expect(image.props("alt")).toBe("Person in a winter coat holding a takeaway cup under warm city lights")
        expect(image.props("width")).toBe("2048")
        expect(image.props("height")).toBe("1365")
        expect(image.props("loading")).toBe("eager")
        expect(image.props("fetchpriority")).toBe("high")
        expect(wrapper.get("h1").text()).toContain("Everyday essentials,")
        expect(wrapper.get("h1").text()).toContain("considered")
        expect(wrapper.get(".ui-btn-accent").attributes("href")).toBe(localizePath("/special-offers", "en"))
        expect(wrapper.get(".ui-btn-secondary").attributes("href")).toBe(localizePath(ALL_PRODUCTS_URL_HANDLE, "en"))
        expect(wrapper.get("section").classes()).toContain("md:grid-cols-2")
        expect(wrapper.find('a[href*="flickr.com"]').exists()).toBe(false)
    })

    it("keeps the headline and shopping controls immediately visible", async () => {
        const wrapper = trackWrapper(await mountSuspended(MainBanner, { route: "/" }))

        expect(wrapper.get("h1").isVisible()).toBe(true)
        expect(wrapper.get(".ui-btn-accent").isVisible()).toBe(true)
        expect(wrapper.get(".ui-btn-secondary").isVisible()).toBe(true)
    })

    it("keeps copy and shopping links usable when the hero image fails", async () => {
        const wrapper = trackWrapper(await mountSuspended(MainBanner, { route: "/" }))

        await wrapper.get(".home-hero__image").trigger("error")

        expect(wrapper.find(".home-hero__image").exists()).toBe(false)
        expect(wrapper.get(".home-hero__media").classes()).toContain("min-h-72")
        expect(wrapper.get("h1").text()).toContain("Everyday essentials,")
        expect(wrapper.get(".ui-btn-accent").attributes("href")).toBe(localizePath("/special-offers", "en"))
        expect(wrapper.get(".ui-btn-secondary").attributes("href")).toBe(localizePath(ALL_PRODUCTS_URL_HANDLE, "en"))
    })
})
