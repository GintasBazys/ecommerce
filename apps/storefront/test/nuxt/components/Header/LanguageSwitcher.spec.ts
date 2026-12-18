import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"

import LanguageSwitcher from "~/components/Header/LanguageSwitcher.vue"
import { useLanguagePreference } from "~/composables/shared/useLanguagePreference"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

describe("LanguageSwitcher", () => {
    afterEach(() => {
        cleanupMountedWrappers()
    })

    it("links to the current page in each language and marks the active one", async () => {
        const wrapper = trackWrapper(await mountSuspended(LanguageSwitcher, { route: "/about" }))

        const links = wrapper.findAll("a")
        expect(links.map((link) => link.attributes("href"))).toEqual(["/about", "/lt/apie-mus"])
        expect(links[0]?.attributes("aria-current")).toBe("true")
        expect(links[1]?.attributes("aria-current")).toBeUndefined()
        expect(links[1]?.attributes("hreflang")).toBe("lt-LT")
        expect(links[1]?.attributes("aria-label")).toBe("Switch language to Lietuvių")
        expect(wrapper.get("nav").attributes("aria-labelledby")).toBe(wrapper.get("p").attributes("id"))
        expect(wrapper.get("p").text()).toBe("Language")
    })

    it("remembers the chosen language and emits navigate", async () => {
        const wrapper = trackWrapper(await mountSuspended(LanguageSwitcher, { props: { variant: "panel" }, route: "/about" }))

        await wrapper.findAll("a")[1]?.trigger("click")

        expect(useLanguagePreference().value).toBe("lt")
        expect(wrapper.emitted("navigate")).toHaveLength(1)
    })
})
