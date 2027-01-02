import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { createError, getQuery } from "h3"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type { CustomerDTO } from "@medusajs/types"

import WishlistPage from "~/pages/account/wishlist.vue"
import { useCustomerStore } from "~/stores/customer"
import { useRegionStore } from "~/stores/region"
import { useWishlistStore } from "~/stores/wishlist"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

let saved: string[] = []
let wishlistFails = false
// Returns a card per id by default.
const productsEndpoint = vi.fn()

registerEndpoint("/api/wishlist", () => {
    if (wishlistFails) {
        throw createError({ statusCode: 503 })
    }
    return {
        success: true,
        wishlist: { items: saved.map((id) => ({ id: `wish${id}`, customer_id: "cus_1", product_id: id })) }
    }
})
registerEndpoint("/api/wishlist/wishprod_24", { method: "DELETE", handler: () => ({ success: true, wishlist_item: {} }) })
registerEndpoint("/api/products/products", (event) => productsEndpoint(String(getQuery(event).ids).split(",")))

const cards = (ids: string[]) => ({
    products: ids.map((id) => ({ id, title: id, handle: id, image: null, summary: "", rating: null, variants: [] }))
})

async function openPage() {
    return trackWrapper(await mountSuspended(WishlistPage))
}

describe("account wishlist page", () => {
    beforeEach(() => {
        useCustomerStore().setCustomer({ id: "cus_1", email: "sam@example.com" } as CustomerDTO)
        const regionStore = useRegionStore()
        regionStore.status = "ready"
        regionStore.regionStoreId = "reg_1"
        regionStore.selectedCountryCode = "lt"
        productsEndpoint.mockReset().mockImplementation(cards)
    })

    afterEach(() => {
        cleanupMountedWrappers()
        wishlistFails = false
        useWishlistStore().clearWishlist()
        useCustomerStore().clearCustomer()
    })

    it("loads one page of saved products per request and steps back when the last page empties", async () => {
        saved = Array.from({ length: 25 }, (_, index) => `prod_${index}`)
        const wrapper = await openPage()

        expect(wrapper.findAll("article")).toHaveLength(24)
        expect(wrapper.text()).toContain("25 saved products")
        expect(productsEndpoint).toHaveBeenCalledTimes(1)

        await wrapper.findAll("nav button").find((button) => button.text() === "2")?.trigger("click")
        await vi.waitFor(() => expect(wrapper.findAll("article h3").map((title) => title.text())).toEqual(["prod_24"]))
        expect(productsEndpoint.mock.calls[1]).toEqual([["prod_24"]])

        await wrapper.get("button[aria-label$='prod_24']").trigger("click")
        await vi.waitFor(() => expect(wrapper.findAll("article")).toHaveLength(24))
        expect(wrapper.find("nav").exists()).toBe(false)
        expect(wrapper.text()).toContain("24 saved products")
    })

    it("says when a saved product is no longer sold", async () => {
        saved = ["prod_sold", "prod_gone"]
        productsEndpoint.mockImplementation(() => cards(["prod_sold"]))
        const wrapper = await openPage()

        expect(wrapper.findAll("article")).toHaveLength(1)
        expect(wrapper.text()).toContain("1 saved product is currently unavailable")
    })

    it("does not call saved products unavailable when they could not be loaded", async () => {
        saved = ["prod_other"]
        productsEndpoint.mockImplementation(() => {
            throw createError({ statusCode: 503 })
        })
        const wrapper = await openPage()

        expect(wrapper.get("[role='alert']").text()).toContain("We could not load products right now")
        expect(wrapper.text()).not.toContain("currently unavailable")
        expect(wrapper.text()).not.toContain("Your wishlist is empty")
    })

    it("offers a retry, not an empty wishlist, when the wishlist could not be loaded", async () => {
        saved = ["prod_saved"]
        wishlistFails = true
        const wrapper = await openPage()

        expect(wrapper.get("[role='alert']").text()).toContain("We could not load products right now")
        expect(wrapper.text()).not.toContain("Your wishlist is empty")

        wishlistFails = false
        await wrapper.get("[role='alert'] button").trigger("click")
        await vi.waitFor(() => expect(wrapper.findAll("article")).toHaveLength(1))
    })

    it("invites shopping when nothing is saved", async () => {
        saved = []
        const wrapper = await openPage()

        expect(wrapper.text()).toContain("Your wishlist is empty")
        expect(productsEndpoint).not.toHaveBeenCalled()
    })
})
