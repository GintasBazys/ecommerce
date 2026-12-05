import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"

import HomeSeoContent from "~/components/Home/HomeSeoContent.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

const content = { heading: "Online shop for everyday essentials", content_html: "<h2>Delivery</h2><p>Free shipping on qualifying orders.</p>" }

describe("HomeSeoContent", () => {
    afterEach(() => cleanupMountedWrappers())

    it("renders the heading as the page H1 and keeps the full text in the DOM while collapsed", async () => {
        const wrapper = trackWrapper(await mountSuspended(HomeSeoContent, { props: { content } }))

        expect(wrapper.get("h1").text()).toBe(content.heading)
        expect(wrapper.text()).toContain("Free shipping on qualifying orders.")
        expect(wrapper.get(".home-seo-content").classes()).toContain("max-h-36")
    })

    it("expands and collapses with an accessible toggle", async () => {
        const wrapper = trackWrapper(await mountSuspended(HomeSeoContent, { props: { content } }))
        // jsdom has no layout, so force the overflowing state the browser would measure.
        ;(wrapper.vm as unknown as { overflows: boolean }).overflows = true
        await wrapper.vm.$nextTick()

        const toggle = wrapper.get("button[aria-controls]")
        expect(toggle.attributes("aria-controls")).toBe(wrapper.get(".home-seo-content").attributes("id"))
        expect(toggle.attributes("aria-expanded")).toBe("false")

        await toggle.trigger("click")
        expect(toggle.attributes("aria-expanded")).toBe("true")
        expect(toggle.text()).toContain("Show less")
        expect(wrapper.get(".home-seo-content").classes()).not.toContain("max-h-36")
    })
})
