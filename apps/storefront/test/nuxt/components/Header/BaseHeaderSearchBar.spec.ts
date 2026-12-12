import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { getQuery } from "h3"
import { afterEach, describe, expect, it, vi } from "vitest"

import BaseHeaderSearchBar from "~/components/Header/BaseHeaderSearchBar.vue"
import { useRegionStore } from "~/stores/region"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

const defaultSearchResponse = {
    count: 2,
    products: [
        { id: "prod_1", title: "Wool coat", handle: "wool-coat" },
        { id: "prod_2", title: "Wool scarf", handle: "wool-scarf" }
    ]
}
let searchHandler: () => unknown = () => defaultSearchResponse
let lastSearchQuery: Record<string, unknown> = {}

registerEndpoint("/api/search", {
    method: "POST",
    handler: (event) => {
        lastSearchQuery = getQuery(event)
        return searchHandler()
    }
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
        searchHandler = () => defaultSearchResponse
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
        expect(lastSearchQuery).toMatchObject({ suggest: "true", limit: "8", region_id: "reg_eu" })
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

    it("ignores a slower response for an earlier query", async () => {
        vi.useFakeTimers()
        let releaseFirst: () => void = () => {}
        const firstReleased = new Promise<void>((resolve) => (releaseFirst = resolve))
        let calls = 0
        // The first request ("wool") answers only after the second ("wool scarf") has.
        searchHandler = async () => {
            calls += 1

            if (calls === 1) {
                await firstReleased
                return defaultSearchResponse
            }

            return { count: 1, products: [defaultSearchResponse.products[1]] }
        }
        const wrapper = await mountSearchBar()
        const input = wrapper.get('input[role="combobox"]')

        await input.trigger("focus")
        await input.setValue("wool")
        await vi.advanceTimersByTimeAsync(300)
        await input.setValue("wool scarf")
        await vi.advanceTimersByTimeAsync(300)
        await flushPromises()
        releaseFirst()
        await vi.advanceTimersByTimeAsync(0)
        await flushPromises()

        expect(wrapper.findAll('[role="option"]').map((option) => option.text())).toEqual([expect.stringContaining("Wool scarf")])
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
