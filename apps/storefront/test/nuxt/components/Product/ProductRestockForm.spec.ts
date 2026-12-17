import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { createError, getQuery, readBody } from "h3"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import ProductRestockForm from "~/components/Product/ProductRestockForm.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

const restockEndpoint = vi.fn()
registerEndpoint("/api/restock-requests", { method: "POST", handler: restockEndpoint })

// Cloudflare's script, passing every check at once.
const turnstile = {
    render: (_container: HTMLElement, options: { callback?: (token: string) => void }) => {
        options.callback?.("turnstile-token")
        return "widget-1"
    },
    reset: () => {},
    remove: () => {}
}

describe("ProductRestockForm", () => {
    beforeEach(() => {
        useRuntimeConfig().public.TURNSTILE_SITE_KEY = "site-key"
        vi.stubGlobal("turnstile", turnstile)
    })

    afterEach(() => {
        vi.unstubAllGlobals()
        cleanupMountedWrappers()
        restockEndpoint.mockReset()
    })

    it("lets a customer change the prefilled email before requesting an alert", async () => {
        let body: unknown
        let query: unknown
        restockEndpoint.mockImplementation(async (event) => {
            body = await readBody(event)
            query = getQuery(event)
            return { success: true }
        })
        const wrapper = trackWrapper(await mountSuspended(ProductRestockForm, {
            props: { variantId: "variant_1", variantTitle: "Large", customerEmail: "account@example.com" }
        }))
        expect((wrapper.get("input").element as HTMLInputElement).value).toBe("account@example.com")
        await wrapper.get("input").setValue(" other@example.com ")
        await wrapper.get("form").trigger("submit")
        await vi.waitFor(() => expect(wrapper.find('[role="status"]').exists()).toBe(true))
        expect(body).toEqual({ variant_id: "variant_1", email: "other@example.com", turnstileToken: "turnstile-token" })
        // The alert email is written in the page's language.
        expect(query).toEqual({ locale: "en-US" })
        expect(wrapper.get('[role="status"]').text()).toContain("one email")
    })

    it.each([
        [409, "Refresh"],
        [500, "couldn't save"]
    ])("shows an actionable message for a %i response and links it to the input", async (statusCode, message) => {
        restockEndpoint.mockImplementation(() => {
            throw createError({ statusCode })
        })
        const wrapper = trackWrapper(await mountSuspended(ProductRestockForm, {
            props: { variantId: "variant_2", variantTitle: "Small" }
        }))
        await wrapper.get("input").setValue("guest@example.com")
        await wrapper.get("form").trigger("submit")
        await vi.waitFor(() => expect(wrapper.find('[role="alert"]').exists()).toBe(true))
        const alert = wrapper.get('[role="alert"]')
        expect(alert.text()).toContain(message)
        expect(wrapper.get("input").attributes("aria-describedby")).toBe(alert.attributes("id"))
    })

    it("shows a token the server rejected at the security check, not as a form error", async () => {
        restockEndpoint.mockImplementation(() => {
            throw createError({ statusCode: 400, statusMessage: "We couldn't verify that you're human. Please try again.", data: { code: "verification_failed" } })
        })
        const wrapper = trackWrapper(await mountSuspended(ProductRestockForm, {
            props: { variantId: "variant_1", variantTitle: "Large" }
        }))
        await wrapper.get("input").setValue("guest@example.com")
        await wrapper.get("form").trigger("submit")
        await vi.waitFor(() => expect(wrapper.find('[role="alert"]').exists()).toBe(true))
        expect(wrapper.get('[role="alert"]').text()).toContain("Security verification failed")
        expect(wrapper.get("input").attributes("aria-invalid")).toBeUndefined()
    })

    it("does not submit when security verification is not configured", async () => {
        useRuntimeConfig().public.TURNSTILE_SITE_KEY = ""
        const wrapper = trackWrapper(await mountSuspended(ProductRestockForm, {
            props: { variantId: "variant_1", variantTitle: "Large" }
        }))
        await wrapper.get("input").setValue("guest@example.com")
        await wrapper.get("form").trigger("submit")
        await vi.waitFor(() => expect(wrapper.find('[role="alert"]').exists()).toBe(true))
        expect(wrapper.get('[role="alert"]').text()).toContain("unavailable")
        expect(restockEndpoint).not.toHaveBeenCalled()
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
