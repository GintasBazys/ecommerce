import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it, vi } from "vitest"

import CheckoutAccountStep from "~/components/Checkout/CheckoutAccountStep.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

function baseProps(overrides: Record<string, unknown> = {}) {
    return {
        identityCompleted: false,
        isGuestIdentity: false,
        checkoutIdentity: "",
        authTab: "login" as const,
        loginEmail: "",
        loginPassword: "",
        regFirstName: "",
        regLastName: "",
        regEmail: "",
        regPassword: "",
        guestEmail: "",
        loginErrors: { email: "", password: "" },
        registerErrors: { first_name: "", last_name: "", email: "", password: "" },
        guestErrors: { email: "" },
        isSubmitting: false,
        isAuthLoading: false,
        ...overrides
    }
}

describe("CheckoutAccountStep", () => {
    afterEach(() => cleanupMountedWrappers())

    it("trims emails but keeps passwords exactly as typed", async () => {
        const wrapper = trackWrapper(await mountSuspended(CheckoutAccountStep, { props: baseProps() }))

        await wrapper.get("#checkout-login-email").setValue("  shopper@example.com ")
        await wrapper.get("#checkout-login-password").setValue(" secret ")

        expect(wrapper.emitted("update:loginEmail")?.at(-1)).toEqual(["shopper@example.com"])
        expect(wrapper.emitted("update:loginPassword")?.at(-1)).toEqual([" secret "])
    })

    it("lists guest checkout first and switches tabs through the authTab model", async () => {
        const wrapper = trackWrapper(await mountSuspended(CheckoutAccountStep, { props: baseProps() }))

        const tabs = wrapper.findAll("button[aria-pressed]")
        expect(tabs.map((tab) => tab.text())).toEqual(["Guest checkout", "Sign in", "Register"])
        await tabs[0]!.trigger("click")

        expect(wrapper.emitted("update:authTab")?.at(-1)).toEqual(["guest"])
    })

    it("shows the guest form with an error linked to the field", async () => {
        const wrapper = trackWrapper(
            await mountSuspended(CheckoutAccountStep, { props: baseProps({ authTab: "guest", guestErrors: { email: "Enter a valid email" } }) })
        )

        const input = wrapper.get("#checkout-guest-email")
        expect(input.attributes("aria-invalid")).toBe("true")
        expect(wrapper.get(`#${input.attributes("aria-describedby")}`).text()).toBe("Enter a valid email")

        await wrapper.get("form").trigger("submit")
        expect(wrapper.emitted("submit-guest")).toHaveLength(1)
    })

    it("collapses to a compact row with Edit for a guest", async () => {
        const wrapper = trackWrapper(
            await mountSuspended(CheckoutAccountStep, {
                props: baseProps({ identityCompleted: true, isGuestIdentity: true, checkoutIdentity: "guest@example.com" })
            })
        )

        expect(wrapper.find("form").exists()).toBe(false)
        expect(wrapper.text()).toContain("Guest checkout")
        expect(wrapper.text()).toContain("guest@example.com")

        await wrapper.findAll("button").find((button) => button.text().startsWith("Edit"))!.trigger("click")
        expect(wrapper.emitted("change-identity")).toHaveLength(1)
    })

    it("has no Edit button for a signed-in customer", async () => {
        const wrapper = trackWrapper(
            await mountSuspended(CheckoutAccountStep, {
                props: baseProps({ identityCompleted: true, isGuestIdentity: false, checkoutIdentity: "member@example.com" })
            })
        )

        expect(wrapper.text()).toContain("Signed in")
        expect(wrapper.text()).toContain("member@example.com")
        expect(wrapper.findAll("button").some((button) => button.text().startsWith("Edit"))).toBe(false)
    })

    it("submits the open form and moves focus to the field that needs attention", async () => {
        const wrapper = trackWrapper(
            await mountSuspended(CheckoutAccountStep, { props: baseProps({ authTab: "guest", guestErrors: { email: "Email is required." } }) })
        )
        document.body.append(wrapper.element)

        await wrapper.get("form").trigger("submit")

        expect(wrapper.emitted("submit-guest")).toHaveLength(1)
        expect(wrapper.emitted("submit-login")).toBeUndefined()
        await vi.waitFor(() => expect(document.activeElement).toBe(wrapper.find('[aria-invalid="true"]').element))
    })
})
