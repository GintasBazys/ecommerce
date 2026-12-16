import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, beforeAll, describe, expect, it } from "vitest"

import { useNuxtApp } from "#app"
import InfoPage from "~/components/Shared/InfoPage.vue"
import { getInfoPage } from "~/utils/info-pages"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

// The pages' English copy, from the app's own messages.
function infoPages() {
    const { t } = useNuxtApp().$i18n
    return { about: getInfoPage("about", t), orderStatus: getInfoPage("orderStatus", t), returns: getInfoPage("returns", t) }
}

describe("InfoPage", () => {
    let INFO_PAGES: ReturnType<typeof infoPages>
    beforeAll(() => {
        INFO_PAGES = infoPages()
    })

    afterEach(() => cleanupMountedWrappers())

    it("renders the heading, breadcrumbs, section links, slots and the support card", async () => {
        const wrapper = trackWrapper(
            await mountSuspended(InfoPage, {
                props: {
                    page: INFO_PAGES.returns,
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
        expect(wrapper.text()).toContain(INFO_PAGES.returns.intro)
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
                props: { page: INFO_PAGES.about, showHelp: false },
                slots: { default: () => "Story" }
            })
        )

        expect(wrapper.find("aside").exists()).toBe(false)
        expect(wrapper.text()).not.toContain("Need help?")
    })

    it("lets a sub-page replace the breadcrumb trail and intro", async () => {
        const wrapper = trackWrapper(
            await mountSuspended(InfoPage, {
                props: {
                    page: INFO_PAGES.orderStatus,
                    intro: "",
                    breadcrumbs: [{ label: "Order status", to: "/order-status" }, { label: "#42" }]
                }
            })
        )

        expect(wrapper.find('a[href="/order-status"]').exists()).toBe(true)
        expect(wrapper.text()).toContain("#42")
        expect(wrapper.text()).not.toContain(INFO_PAGES.orderStatus.intro)
    })
})
