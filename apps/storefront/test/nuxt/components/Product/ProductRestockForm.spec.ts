import { mountSuspended } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { afterEach, describe, expect, it, vi } from "vitest"

import ProductRestockForm from "~/components/Product/ProductRestockForm.vue"
import { requestRestock } from "~/utils/restock"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

vi.mock("~/utils/restock", () => ({ requestRestock: vi.fn() }))

describe("ProductRestockForm", () => {
    afterEach(() => cleanupMountedWrappers())

    it("lets a customer change the prefilled email before requesting an alert", async () => {
        vi.mocked(requestRestock).mockResolvedValue({ success: true })
        const wrapper = trackWrapper(await mountSuspended(ProductRestockForm, {
            props: { variantId: "variant_1", variantTitle: "Large", customerEmail: "account@example.com" }
        }))
        expect((wrapper.get("input").element as HTMLInputElement).value).toBe("account@example.com")
        await wrapper.get("input").setValue("other@example.com")
        await wrapper.get("form").trigger("submit")
        await flushPromises()
        expect(requestRestock).toHaveBeenCalledWith("variant_1", "other@example.com")
        expect(wrapper.get('[role="status"]').text()).toContain("one email")
    })

    it("shows an actionable message when stock returns before submission", async () => {
        const wrapper = trackWrapper(await mountSuspended(ProductRestockForm, {
            props: { variantId: "variant_2", variantTitle: "Small" }
        }))
        vi.mocked(requestRestock).mockRejectedValue({ statusCode: 409 })
        await wrapper.get("input").setValue("guest@example.com")
        await wrapper.get("form").trigger("submit")
        await flushPromises()
        expect(wrapper.get('[role="alert"]').text()).toContain("Refresh")
    })

    it("updates a late customer prefill without overwriting edits and clears it on sign-out", async () => {
        const wrapper = trackWrapper(await mountSuspended(ProductRestockForm, {
            props: { variantId: "variant_1", variantTitle: "Large" }
        }))
        const input = wrapper.get("input")
        await wrapper.setProps({ customerEmail: "account@example.com" })
        expect((input.element as HTMLInputElement).value).toBe("account@example.com")
        await input.setValue("other@example.com")
        await wrapper.setProps({ customerEmail: "updated@example.com" })
        expect((input.element as HTMLInputElement).value).toBe("other@example.com")
        await wrapper.setProps({ customerEmail: null })
        expect((input.element as HTMLInputElement).value).toBe("")
    })
})
