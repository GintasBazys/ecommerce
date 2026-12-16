import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"
import { defineComponent, h } from "vue"

import AccountLayout from "~/layouts/account.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

async function mountLayout(route: string) {
    const customerStore = useCustomerStore()
    customerStore.setCustomer({ id: "cus_01", email: "ada@example.com", first_name: "Ada", last_name: "Lovelace" } as Parameters<
        typeof customerStore.setCustomer
    >[0])

    const Host = defineComponent({
        setup: () => () => h(AccountLayout, null, { default: () => h("p", { id: "page-content" }, "Page content") })
    })

    return trackWrapper(await mountSuspended(Host, { route }))
}

describe("account layout", () => {
    afterEach(() => cleanupMountedWrappers())

    it("shows breadcrumbs, a plain page title and marks the current section", async () => {
        const wrapper = await mountLayout("/account/wishlist")

        expect(wrapper.get("h1").text()).toBe("Wishlist")
        expect(wrapper.get('nav[aria-label="Breadcrumb"]').text().replace(/\s+/g, " ")).toBe("Home › My account › Wishlist")

        const current = wrapper.findAll('nav[aria-label="Account"] [aria-current="page"]')
        expect(current).toHaveLength(1)
        expect(current[0]?.text()).toBe("Wishlist")
        expect(current[0]?.attributes("href")).toBe("/account/wishlist")

        expect(wrapper.text()).toContain("Ada Lovelace")
        expect(wrapper.text()).toContain("ada@example.com")
        expect(wrapper.find("#page-content").exists()).toBe(true)
        expect(wrapper.findAll("button").some((button) => button.text() === "Log out")).toBe(true)
    })

    it("titles the dashboard My account", async () => {
        const wrapper = await mountLayout("/account")

        expect(wrapper.get("h1").text()).toBe("My account")
        expect(wrapper.get('nav[aria-label="Account"] [aria-current="page"]').text()).toBe("Overview")
    })

    it("marks the current section on its Lithuanian path", async () => {
        const wrapper = await mountLayout("/lt/paskyra/noru-sarasas")

        expect(wrapper.get("h1").text()).toBe("Norų sąrašas")
        const current = wrapper.get('nav[aria-label="Paskyra"] [aria-current="page"]')
        expect(current.text()).toBe("Norų sąrašas")
        expect(current.attributes("href")).toBe("/lt/paskyra/noru-sarasas")
    })
})
