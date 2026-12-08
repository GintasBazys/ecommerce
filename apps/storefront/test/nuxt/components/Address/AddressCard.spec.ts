import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"
import { nextTick } from "vue"

import type { CustomerAddress } from "~/types/checkout"

import AddressCard from "~/components/Address/AddressCard.vue"
import { cleanupDocumentBody, cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

function address(overrides: Partial<CustomerAddress> = {}): CustomerAddress {
    return {
        id: "addr_01",
        address_name: "Home",
        first_name: "Ada",
        last_name: "Lovelace",
        company: null,
        address_1: "1 Main Street",
        address_2: null,
        city: "Vilnius",
        province: "Vilnius County",
        postal_code: "01100",
        country_code: "lt",
        phone: "+37060000000",
        is_default_shipping: true,
        is_default_billing: false,
        customer_id: "cus_01",
        metadata: null,
        created_at: "2026-12-01T09:00:00.000Z",
        updated_at: "2026-12-01T09:00:00.000Z",
        ...overrides
    } as CustomerAddress
}

function bodyButton(text: string): HTMLButtonElement {
    const button = [...document.body.querySelectorAll<HTMLButtonElement>("button")].find((element) => element.textContent?.trim() === text)

    if (!button) {
        throw new Error(`${text} button was not found`)
    }

    return button
}

async function mountCard() {
    return trackWrapper(await mountSuspended(AddressCard, { props: { address: address() }, attachTo: document.body }))
}

describe("AddressCard", () => {
    afterEach(() => {
        cleanupMountedWrappers()
        cleanupDocumentBody()
    })

    it("shows the name, address lines, phone and default badge", async () => {
        const wrapper = await mountCard()

        expect(wrapper.get("h3").text()).toBe("Ada Lovelace")
        expect(wrapper.get("address").text()).toContain("1 Main Street")
        expect(wrapper.get("address").text()).toContain("01100 Vilnius")
        expect(wrapper.get("address").text()).toContain("+37060000000")
        expect(wrapper.text()).toContain("Default shipping")
        expect(wrapper.text()).not.toContain("Default billing")
    })

    it("labels every row and marks missing details", async () => {
        const wrapper = trackWrapper(
            await mountSuspended(AddressCard, { props: { address: address({ phone: "", city: "", postal_code: "", province: "", country_code: "" }) } })
        )

        const rows = Object.fromEntries(wrapper.findAll("dt").map((term) => [term.text(), term.element.nextElementSibling?.textContent?.trim()]))

        expect(rows).toEqual({ Company: "Not added", Street: "1 Main Street", City: "Not added", Phone: "Not added" })
    })

    it("emits edit with the address", async () => {
        const wrapper = await mountCard()

        await wrapper.get('button[aria-label="Edit Home"]').trigger("click")

        expect(wrapper.emitted("edit")?.[0]?.[0]).toMatchObject({ id: "addr_01" })
    })

    it("asks for confirmation before deleting", async () => {
        const wrapper = await mountCard()

        await wrapper.get('button[aria-label="Delete Home"]').trigger("click")
        await nextTick()

        expect(document.body.querySelector('[role="dialog"]')?.textContent).toContain("Delete this address?")
        expect(wrapper.emitted("delete")).toBeUndefined()

        bodyButton("Delete address").click()
        await nextTick()

        expect(wrapper.emitted("delete")).toEqual([["addr_01"]])
    })

    it("keeps the address when the confirmation is cancelled", async () => {
        const wrapper = await mountCard()

        await wrapper.get('button[aria-label="Delete Home"]').trigger("click")
        await nextTick()
        bodyButton("Cancel").click()
        await nextTick()

        expect(wrapper.emitted("delete")).toBeUndefined()
        expect(document.body.textContent).not.toContain("Delete this address?")
    })
})
