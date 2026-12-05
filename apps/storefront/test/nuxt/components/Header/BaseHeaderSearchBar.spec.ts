import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { afterEach, describe, expect, it, vi } from "vitest"

import BaseHeaderSearchBar from "~/components/Header/BaseHeaderSearchBar.vue"
import { useRegionStore } from "~/stores/region"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

registerEndpoint("/api/search", {
    method: "POST",
    handler: () => ({
        count: 2,
        products: [
            { id: "prod_1", title: "Wool coat", handle: "wool-coat" },
            { id: "prod_2", title: "Wool scarf", handle: "wool-scarf" }
        ]
    })
})

async function mountSearchBar(regionReady = true) {
    const regionStore = useRegionStore()
    regionStore.regionStoreId = regionReady ? "reg_eu" : null
    regionStore.selectedCountryCode = regionReady ? "lt" : null
    regionStore.status = regionReady ? "ready" : "idle"

    return trackWrapper(await mountSuspended(BaseHeaderSearchBar))
}

describe("BaseHeaderSearchBar", () => {
    afterEach(() => {
        vi.useRealTimers()
        cleanupMountedWrappers()
    })

    it("is a labelled combobox that stays closed under the minimum query length", async () => {
        const wrapper = await mountSearchBar()
        const input = wrapper.get('input[role="combobox"]')

        expect(wrapper.get(`label[for="${input.attributes("id")}"]`).text()).toBe("Search products")
        await input.setValue("wo")

        expect(input.attributes("aria-expanded")).toBe("false")
    })

    it("shows suggestions and moves the active option with the arrow keys", async () => {
        vi.useFakeTimers()
        const wrapper = await mountSearchBar()
        const input = wrapper.get('input[role="combobox"]')

        await input.trigger("focus")
        await input.setValue("wool")
        await vi.advanceTimersByTimeAsync(300)
        await flushPromises()

        expect(input.attributes("aria-expanded")).toBe("true")
        const options = wrapper.findAll('[role="option"]')
        expect(options.map((option) => option.text())).toEqual([expect.stringContaining("Wool coat"), expect.stringContaining("Wool scarf")])

        await input.trigger("keydown", { key: "ArrowDown" })
        expect(input.attributes("aria-activedescendant")).toBe(options[0]!.attributes("id"))
        expect(options[0]!.attributes("aria-selected")).toBe("true")

        await input.trigger("keydown", { key: "ArrowUp" })
        expect(input.attributes("aria-activedescendant")).toBe(options[1]!.attributes("id"))

        await input.trigger("keydown", { key: "Escape" })
        expect(input.attributes("aria-expanded")).toBe("false")
    })

    it("does not search before regional context is ready", async () => {
        vi.useFakeTimers()
        const fetchMock = vi.fn()
        vi.stubGlobal("$fetch", fetchMock)
        const wrapper = await mountSearchBar(false)

        await wrapper.get('input[role="combobox"]').setValue("wool")
        await vi.advanceTimersByTimeAsync(300)
        await flushPromises()

        expect(fetchMock).not.toHaveBeenCalled()
        expect(wrapper.text()).toContain("Search is unavailable until regional pricing is restored.")
        vi.unstubAllGlobals()
    })
})
