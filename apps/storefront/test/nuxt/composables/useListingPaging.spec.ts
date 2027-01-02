import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { getQuery, readBody } from "h3"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { computed, defineComponent, h, ref } from "vue"

import { useCategoryListing } from "~/composables/category/useCategoryListing"
import { useSearchListing } from "~/composables/shared/useSearchListing"
import { useRegionStore } from "~/stores/region"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

const NO_FACETS = { categories: [], collections: [], types: [], tags: [] }
let holdNext: Promise<void> | undefined

async function listing(count: number) {
    await holdNext
    return { products: [], count, offset: 0, limit: 24, facets: NO_FACETS, priceRange: { min: null, max: null, currencyCode: "eur" } }
}

// "shirt" and the unfiltered category have many pages, everything else one.
registerEndpoint("/api/search", { method: "POST", handler: async (event) => listing((await readBody(event)).q === "shirt" ? 500 : 1) })
registerEndpoint("/api/products/category-products", (event) => listing(getQuery(event).in_stock_only === "true" ? 1 : 500))

const SearchProbe = defineComponent({
    async setup() {
        const { isPageOutOfRange, loading } = await useSearchListing()
        return () => h("p", `${isPageOutOfRange.value}|${loading.value}`)
    }
})
const CategoryProbe = defineComponent({
    async setup() {
        const { isPageOutOfRange, loading } = await useCategoryListing({ category: ref(null), childCategories: ref([]), isAllProductsPage: computed(() => true) })
        return () => h("p", `${isPageOutOfRange.value}|${loading.value}`)
    }
})

describe("going back to a later page of a listing", () => {
    beforeEach(() => {
        const regionStore = useRegionStore()
        regionStore.status = "ready"
        regionStore.regionStoreId = "reg_1"
        regionStore.selectedCountryCode = "lt"
        holdNext = undefined
    })

    afterEach(() => cleanupMountedWrappers())

    it.each([
        { name: "search", probe: SearchProbe, later: "/search?q=shirt&page=3", short: "/search?q=mug", beyond: "/search?q=mug&page=3" },
        { name: "category", probe: CategoryProbe, later: "/category/all?page=3", short: "/category/all?stock=1", beyond: "/category/all?stock=1&page=3" }
    ])("waits for the $name results before calling the page missing", async ({ probe, later, short, beyond }) => {
        const wrapper = trackWrapper(await mountSuspended(probe, { route: later }))
        expect(wrapper.text()).toBe("false|false")

        const router = useRouter()
        await router.push(short)
        await flushPromises()
        await vi.waitFor(() => expect(wrapper.text()).toBe("false|false"))

        let release = () => {}
        holdNext = new Promise((resolve) => {
            release = resolve
        })
        await router.push(later)
        await flushPromises()
        expect(wrapper.text()).toBe("false|true")

        release()
        await vi.waitFor(() => expect(wrapper.text()).toBe("false|false"))

        // A page that really is past the end is still reported.
        await router.push(beyond)
        await vi.waitFor(() => expect(wrapper.text()).toBe("true|false"))
    })
})
