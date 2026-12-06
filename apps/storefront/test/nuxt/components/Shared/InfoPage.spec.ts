import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"

import InfoPage from "~/components/Shared/InfoPage.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

describe("InfoPage", () => {
    afterEach(() => cleanupMountedWrappers())

    it("renders the heading, breadcrumbs, section links, slots and the support card", async () => {
        const wrapper = trackWrapper(
            await mountSuspended(InfoPage, {
                props: {
                    title: "Returns & Refunds",
                    breadcrumbLabel: "Returns",
                    intro: "Return eligible items within 30 days.",
                    updated: "25 April 2026",
                    sections: [
                        { id: "return-policy", label: "Return policy" },
                        { id: "how-to-return", label: "How to return" }
                    ]
                },
                slots: {
                    default: () => "Main content",
                    actions: () => "Action buttons"
                }
            })
        )

        expect(wrapper.get("h1").text()).toBe("Returns & Refunds")
        expect(wrapper.text()).toContain("Return eligible items within 30 days.")
        expect(wrapper.text()).toContain("Last updated 25 April 2026")
        expect(wrapper.text()).toContain("Main content")
        expect(wrapper.text()).toContain("Action buttons")
        expect(wrapper.find('a[href="/"]').exists()).toBe(true)

        const sectionLinks = wrapper.findAll('nav[aria-label="On this page"] a').map((link) => link.attributes("href"))
        expect(sectionLinks).toEqual(["#return-policy", "#how-to-return"])

        expect(wrapper.text()).toContain("Need help?")
        expect(wrapper.find('a[href="/contact"]').exists()).toBe(true)
    })

    it("drops the side rail when there is nothing to put in it", async () => {
        const wrapper = trackWrapper(
            await mountSuspended(InfoPage, {
                props: { title: "About", breadcrumbLabel: "About", showHelp: false },
                slots: { default: () => "Story" }
            })
        )

        expect(wrapper.find("aside").exists()).toBe(false)
        expect(wrapper.text()).not.toContain("Need help?")
    })
})
