import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"

import type { CheckoutStep } from "~/types/checkout"
import type { ShippingOption } from "~/types/interfaces"

import CheckoutPaymentStep from "~/components/Checkout/CheckoutPaymentStep.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

const shippingOptions = [{ id: "so_1", name: "Standard", prices: [] }] as unknown as ShippingOption[]

function baseProps(overrides: Record<string, unknown> = {}) {
    return {
        currentStep: "payment" as CheckoutStep,
        addressCompleted: true,
        isShippingLoading: false,
        shippingOptions,
        selectedShippingOptionId: null,
        clientSecretValue: "secret",
        isPaymentInitializing: false,
        isLoading: false,
        isRedirectingToOrder: false,
        getShippingOptionLabel: (option: ShippingOption) => option.name,
        ...overrides
    }
}

describe("CheckoutPaymentStep", () => {
    afterEach(() => cleanupMountedWrappers())

    it("stays collapsed until the address is saved", async () => {
        const wrapper = trackWrapper(await mountSuspended(CheckoutPaymentStep, { props: baseProps({ currentStep: "address" }) }))

        expect(wrapper.find("#payment-element").exists()).toBe(false)
        expect(wrapper.get("h2").text()).toContain("Shipping and payment")
    })

    it("requires a shipping method before payment", async () => {
        const wrapper = trackWrapper(await mountSuspended(CheckoutPaymentStep, { props: baseProps() }))

        const pay = wrapper.findAll("button").find((button) => button.text() === "Pay now")!
        expect(pay.attributes("disabled")).toBeDefined()
        expect(wrapper.get(`#${pay.attributes("aria-describedby")}`).text()).toBe("Select a shipping method to continue.")

        await wrapper.get('input[type="radio"]').trigger("change")
        expect(wrapper.emitted("update:selectedShippingOptionId")?.at(-1)).toEqual(["so_1"])
    })

    it("shows secure checkout and the returns link next to the pay button", async () => {
        const wrapper = trackWrapper(await mountSuspended(CheckoutPaymentStep, { props: baseProps({ selectedShippingOptionId: "so_1" }) }))

        const pay = wrapper.findAll("button").find((button) => button.text() === "Pay now")!
        expect(pay.attributes("disabled")).toBeUndefined()
        expect(wrapper.text()).toContain("Secure checkout")
        expect(wrapper.text()).toContain("30-day returns")
        expect(wrapper.get('a[href="/returns"]').text()).toBe("Details")

        await pay.trigger("click")
        expect(wrapper.emitted("submit")).toHaveLength(1)
    })
})
