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
        emailDeliveryLabel: null,
        isEmailDeliveryMissing: false,
        selectedShippingOptionId: null,
        clientSecretValue: "secret",
        isPaymentRequired: true,
        storeCreditLabel: null,
        isPaymentInitializing: false,
        isLoading: false,
        isRedirecting: false,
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

    it("shows email delivery for a cart of gift cards only, with no method to pick", async () => {
        const wrapper = trackWrapper(
            await mountSuspended(CheckoutPaymentStep, { props: baseProps({ shippingOptions: [], emailDeliveryLabel: "Email delivery - Free" }) })
        )

        expect(wrapper.find('input[type="radio"]').exists()).toBe(false)
        expect(wrapper.text()).not.toContain("No shipping methods are available")
        expect(wrapper.text()).toContain("Email delivery - Free, codes sent to your email")
        const pay = wrapper.findAll("button").find((button) => button.text() === "Pay now")!
        expect(pay.attributes("disabled")).toBeUndefined()
    })

    it("blocks payment when gift cards can't be delivered", async () => {
        const wrapper = trackWrapper(
            await mountSuspended(CheckoutPaymentStep, { props: baseProps({ selectedShippingOptionId: "so_1", isEmailDeliveryMissing: true }) })
        )

        const pay = wrapper.findAll("button").find((button) => button.text() === "Pay now")!
        expect(pay.attributes("disabled")).toBeDefined()
        expect(wrapper.text()).toContain("Gift cards can't be delivered right now")
    })

    it("places the order without a card payment when gift cards cover it", async () => {
        const wrapper = trackWrapper(
            await mountSuspended(CheckoutPaymentStep, {
                props: baseProps({ selectedShippingOptionId: "so_1", clientSecretValue: null, isPaymentRequired: false })
            })
        )

        expect(wrapper.find("#payment-element").exists()).toBe(false)
        expect(wrapper.text()).toContain("Your gift cards or store credit cover this order")
        const place = wrapper.findAll("button").find((button) => button.text() === "Place order")!
        expect(place.attributes("disabled")).toBeUndefined()
        await place.trigger("click")
        expect(wrapper.emitted("submit")).toHaveLength(1)
    })

    it("offers store credit to customers who have some", async () => {
        const hidden = trackWrapper(await mountSuspended(CheckoutPaymentStep, { props: baseProps() }))
        expect(hidden.text()).not.toContain("Use store credit")

        const wrapper = trackWrapper(
            await mountSuspended(CheckoutPaymentStep, { props: baseProps({ storeCreditLabel: "€40.00", useStoreCredit: false }) })
        )

        expect(wrapper.text()).toContain("Use store credit (€40.00 available)")
        await wrapper.get('input[type="checkbox"]').setValue(true)
        expect(wrapper.emitted("update:useStoreCredit")).toEqual([[true]])
    })

    it("does not say payment is loading when credit covers the order", async () => {
        const updating = trackWrapper(
            await mountSuspended(CheckoutPaymentStep, {
                props: baseProps({ selectedShippingOptionId: "so_1", clientSecretValue: null, isPaymentRequired: false, isPaymentInitializing: true })
            })
        )
        expect(updating.text()).toContain("Updating your order total.")
        expect(updating.text()).not.toContain("Payment details are still loading")

        const placing = trackWrapper(
            await mountSuspended(CheckoutPaymentStep, {
                props: baseProps({
                    selectedShippingOptionId: "so_1",
                    clientSecretValue: null,
                    isPaymentRequired: false,
                    isPaymentInitializing: true,
                    isLoading: true
                })
            })
        )
        expect(placing.text()).not.toContain("Updating your order total.")
        expect(placing.findAll("button").some((button) => button.text() === "Placing order...")).toBe(true)
    })

    it.each([{ isLoading: true }, { isRedirecting: true }])("locks the choices while the payment is being taken (%o)", async (state) => {
        const props = baseProps({ selectedShippingOptionId: "so_1", storeCreditLabel: "€5.00", ...state })
        const wrapper = trackWrapper(await mountSuspended(CheckoutPaymentStep, { props }))

        for (const input of wrapper.findAll("input")) {
            expect(input.attributes("disabled")).toBeDefined()
        }
    })
})
