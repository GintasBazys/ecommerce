import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"

import BaseHeaderCountryDialog from "~/components/Header/BaseHeaderCountryDialog.vue"
import { cleanupDocumentBody, cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

const countries = ["Lithuania", "Latvia", "Estonia", "Poland", "Germany", "France", "Spain"].map((title) => ({
    title,
    value: title.slice(0, 2).toLowerCase()
}))

async function mountDialog(selectedCountry = "lt") {
    return trackWrapper(
        await mountSuspended(BaseHeaderCountryDialog, {
            props: { open: true, countries, selectedCountry, saving: false }
        })
    )
}

function radios(): HTMLInputElement[] {
    return [...document.body.querySelectorAll<HTMLInputElement>('input[name="shipping-country"]')]
}

function saveButton(): HTMLButtonElement | undefined {
    return [...document.body.querySelectorAll("button")].find((button) => button.textContent?.trim() === "Save")
}

describe("BaseHeaderCountryDialog", () => {
    afterEach(() => {
        cleanupMountedWrappers()
        cleanupDocumentBody()
    })

    it("shows the first countries as chips and the rest in a select, with the current country checked", async () => {
        await mountDialog()

        expect(document.body.textContent).toContain("Choose your shipping country")
        expect(radios().map((radio) => radio.value)).toEqual(["li", "la", "es", "po", "ge"])
        expect(radios().find((radio) => radio.checked)?.value).toBeUndefined()
        const options = [...document.body.querySelectorAll("select option")].map((option) => option.textContent?.trim())
        expect(options).toEqual(["Choose a country", "France", "Spain"])
    })

    it("emits the chip the shopper picked on save", async () => {
        const wrapper = await mountDialog("li")

        expect(radios().find((radio) => radio.checked)?.value).toBe("li")
        radios()[4]!.click()
        await wrapper.vm.$nextTick()
        saveButton()!.click()

        expect(wrapper.emitted("save")).toEqual([["ge"]])
    })

    it("emits a country chosen from the select", async () => {
        const wrapper = await mountDialog("li")
        const select = document.body.querySelector("select")!

        select.value = "sp"
        select.dispatchEvent(new Event("change"))
        await wrapper.vm.$nextTick()
        saveButton()!.click()

        expect(wrapper.emitted("save")).toEqual([["sp"]])
    })

    it("closes without saving when the country is unchanged", async () => {
        const wrapper = await mountDialog("li")

        saveButton()!.click()

        expect(wrapper.emitted("save")).toBeUndefined()
        expect(wrapper.emitted("close")).toHaveLength(1)
    })
})
