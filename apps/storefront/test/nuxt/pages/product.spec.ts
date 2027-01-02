import { mockNuxtImport, mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { createError, getQuery, type H3Event } from "h3"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import ProductPage from "~/pages/product/[id].vue"
import { useRegionStore } from "~/stores/region"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

const price = (calculated: number, original: number, type: string | null) => ({
    calculated_amount: calculated,
    calculated_amount_with_tax: calculated * 1.21,
    calculated_amount_without_tax: calculated,
    original_amount: original,
    original_amount_with_tax: original * 1.21,
    currency_code: "eur",
    calculated_price: { price_list_type: type }
})
const stocked = { manage_inventory: true, inventory_quantity: 3 }

const shirt = {
    id: "prod_1",
    title: "Shirt",
    handle: "shirt",
    description: "A shirt.",
    images: [],
    variants: [
        { id: "variant_sold_out", title: "S", manage_inventory: true, inventory_quantity: 0, calculated_price: price(10, 10, null) },
        { id: "variant_regular", title: "M", ...stocked, calculated_price: price(10, 10, null) },
        { id: "variant_offer", title: "L", ...stocked, calculated_price: price(9.99, 20, "sale") }
    ]
}

const productEndpoint = vi.fn()
registerEndpoint("/api/products/product", (event) => productEndpoint(getQuery(event).handle))
registerEndpoint("/api/products/products", () => ({ products: [], count: 0 }))
registerEndpoint("/api/reviews/list-reviews", () => ({
    reviews: [{ id: "r1", rating: 5, title: "Nice", first_name: "Sam", last_name: "Lee", content: "Great", created_at: "2026-01-01" }],
    count: 37,
    average_rating: 4.2
}))

// The server request the page answers. Only these tests see it; outside them it is undefined, as in the browser.
const serverEvent = vi.hoisted(() => ({ current: undefined as H3Event | undefined, setStatus: vi.fn() }))
mockNuxtImport("useRequestEvent", () => () => serverEvent.current)
mockNuxtImport("setResponseStatus", () => serverEvent.setStatus)

let visit = 0

// A new handle for every visit, so no test reads another one's cached product.
async function openPage() {
    const wrapper = trackWrapper(await mountSuspended(ProductPage, { route: `/product/shirt-${++visit}` }))
    await flushPromises()
    return wrapper
}

const robots = () => document.head.querySelector("meta[name='robots']")?.getAttribute("content")

function productSchema() {
    const nodes = [...document.head.querySelectorAll("script[type='application/ld+json']")].flatMap((script) => {
        const json = JSON.parse(script.textContent ?? "{}")
        return json["@graph"] ?? [json]
    })
    return nodes.find((node) => node["@type"] === "Product")
}

describe("product page", () => {
    beforeEach(() => {
        const regionStore = useRegionStore()
        regionStore.status = "ready"
        regionStore.regionStoreId = "reg_1"
        regionStore.selectedCountryCode = "lt"
        productEndpoint.mockReset().mockReturnValue({ product: shirt })
        serverEvent.setStatus.mockReset()
        serverEvent.current = { context: {} } as H3Event
    })

    afterEach(() => {
        cleanupMountedWrappers()
        serverEvent.current = undefined
    })

    it("opens on the variant its card shows and describes that price and every review to search engines", async () => {
        const wrapper = await openPage()

        expect(wrapper.text()).toContain("€12.09")
        expect(wrapper.text()).toContain("€24.20")
        await vi.waitFor(() =>
            expect(productSchema()).toMatchObject({
                offers: { price: 12.09, priceCurrency: "EUR" },
                aggregateRating: { ratingValue: 4.2, reviewCount: 37 }
            })
        )
        expect(serverEvent.setStatus).not.toHaveBeenCalled()
    })

    it("answers 503, not a missing product, when the product cannot be loaded", async () => {
        productEndpoint.mockImplementation(() => {
            throw createError({ statusCode: 502 })
        })
        const wrapper = await openPage()

        expect(wrapper.text()).toContain("This product could not be loaded")
        expect(serverEvent.setStatus.mock.calls.map(([, status]) => status)).toEqual([503])
        await vi.waitFor(() => expect(document.title).toContain("This product could not be loaded"))
        expect(robots()).toBeUndefined()
    })

    it("answers 503 with a retry when the region cannot be loaded", async () => {
        useRegionStore().status = "error"
        const wrapper = await openPage()

        expect(wrapper.text()).toContain("This product could not be loaded")
        expect(productEndpoint).not.toHaveBeenCalled()
        expect(serverEvent.setStatus.mock.calls.map(([, status]) => status)).toEqual([503])

        // What the retry does first: the page must not go blank while the region loads again.
        useRegionStore().status = "loading"
        await flushPromises()
        expect(wrapper.text()).toContain("Loading product")
    })

    it("answers 404 and asks not to be indexed when there is no such product", async () => {
        productEndpoint.mockReturnValue({ product: null })
        await openPage()

        expect(serverEvent.setStatus.mock.calls.map(([, status]) => status)).toEqual([404])
        await vi.waitFor(() => expect(robots()).toContain("noindex"))
    })
})
