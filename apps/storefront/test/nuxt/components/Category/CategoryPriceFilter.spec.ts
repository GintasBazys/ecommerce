import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"

import CategoryPriceFilter from "~/components/Category/CategoryPriceFilter.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

const bounds = { min: 10, max: 100, currencyCode: "EUR" }

async function mountFilter(min: number | null = null, max: number | null = null) {
    return trackWrapper(await mountSuspended(CategoryPriceFilter, { props: { bounds, price: { min, max } } }))
}

describe("CategoryPriceFilter", () => {
    afterEach(() => cleanupMountedWrappers())

    it("rounds a typed minimum down and a typed maximum up, so no product inside the range is excluded", async () => {
        const minWrapper = await mountFilter()
        await minWrapper.findAll("input")[0]!.setValue("12.6")
        expect(minWrapper.emitted("update:price")?.at(-1)).toEqual([{ min: 12, max: null }])

        const maxWrapper = await mountFilter()
        await maxWrapper.findAll("input")[1]!.setValue("40.2")
        expect(maxWrapper.emitted("update:price")?.at(-1)).toEqual([{ min: null, max: 41 }])
    })

    it("clears a rejected value from the field and applies nothing", async () => {
        const wrapper = await mountFilter()
        const minInput = wrapper.findAll("input")[0]!

        await minInput.setValue("-5")

        expect((minInput.element as HTMLInputElement).value).toBe("")
        expect(wrapper.emitted("update:price")).toBeUndefined()
    })

    it("swaps a reversed range in one update instead of sending it as typed", async () => {
        const wrapper = await mountFilter(null, 20)

        await wrapper.findAll("input")[0]!.setValue("50")

        expect(wrapper.emitted("update:price")).toEqual([[{ min: 20, max: 50 }]])
    })

    it("splits the price span into three presets and clears a preset chosen again", async () => {
        const wrapper = await mountFilter(null, 40)
        const presets = wrapper.findAll("button")

        expect(presets).toHaveLength(3)
        expect(presets[0]!.attributes("aria-pressed")).toBe("true")

        await presets[0]!.trigger("click")

        expect(wrapper.emitted("update:price")?.at(-1)).toEqual([{ min: null, max: null }])
    })
})
