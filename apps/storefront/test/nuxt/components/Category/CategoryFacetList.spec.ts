import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"

import type { FacetItem } from "~/types/category-listing"

import CategoryFacetList from "~/components/Category/CategoryFacetList.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

const items: FacetItem[] = Array.from({ length: 9 }, (_, index) => ({ id: `item_${index}`, label: `Option ${index}`, count: index + 1 }))

describe("CategoryFacetList", () => {
    afterEach(() => cleanupMountedWrappers())

    it("shows the first six options, keeps selected ones visible and expands on request", async () => {
        const wrapper = trackWrapper(await mountSuspended(CategoryFacetList, { props: { items, selectedIds: ["item_8"] } }))

        expect(wrapper.findAll("input[type='checkbox']")).toHaveLength(7)
        expect(wrapper.text()).toContain("Option 8")

        const toggle = wrapper.find("button")
        expect(toggle.text()).toBe("Show all (9)")
        await toggle.trigger("click")

        expect(wrapper.findAll("input[type='checkbox']")).toHaveLength(9)
        expect(wrapper.find("button").text()).toBe("Show less")
    })

    it("emits the updated selection when an option is ticked", async () => {
        const wrapper = trackWrapper(await mountSuspended(CategoryFacetList, { props: { items: items.slice(0, 3), selectedIds: [] } }))

        await wrapper.findAll("input[type='checkbox']")[1]!.setValue(true)

        expect(wrapper.emitted("update:selectedIds")?.at(-1)).toEqual([["item_1"]])
        expect(wrapper.find("button").exists()).toBe(false)
    })
})
