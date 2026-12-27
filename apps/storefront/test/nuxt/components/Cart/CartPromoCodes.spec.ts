import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { createError, readBody } from "h3"
import { afterEach, describe, expect, it, vi } from "vitest"

import CartPromoCodes from "~/components/Cart/CartPromoCodes.vue"
import { useCartStore } from "~/stores/cart"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

const applyEndpoint = vi.fn()
const removeEndpoint = vi.fn()
registerEndpoint("/api/cart/apply-promotion", { method: "POST", handler: applyEndpoint })
registerEndpoint("/api/cart/remove-promotion", { method: "DELETE", handler: removeEndpoint })

function baseProps(overrides: Record<string, unknown> = {}) {
    return { cartId: "cart_1", promotions: [], currencyCode: "eur", disabled: false, ...overrides }
}

describe("CartPromoCodes", () => {
    afterEach(() => {
        applyEndpoint.mockReset()
        removeEndpoint.mockReset()
        vi.restoreAllMocks()
        cleanupMountedWrappers()
    })

    it("applies a trimmed code, reloads the cart and clears the field", async () => {
        const loadCart = vi.spyOn(useCartStore(), "loadCart").mockResolvedValue(undefined)
        applyEndpoint.mockImplementation(async (event) => {
            expect(await readBody(event)).toEqual({ cartId: "cart_1", promoCode: "SAVE10" })
            return { success: true }
        })
        const wrapper = trackWrapper(await mountSuspended(CartPromoCodes, { props: baseProps() }))

        const input = wrapper.get<HTMLInputElement>('input[name="couponTextInput"]')
        expect(wrapper.get(`label[for="${input.attributes("id")}"]`).text()).toBe("Promo code")
        await input.setValue("  SAVE10 ")
        await wrapper.get("form").trigger("submit")

        await vi.waitFor(() => expect(loadCart).toHaveBeenCalled())
        await vi.waitFor(() => expect(input.element.value).toBe(""))
    })

    it("shows a rejected code as an error linked to the field and opens the section", async () => {
        applyEndpoint.mockImplementation(() => {
            throw createError({ statusCode: 400, statusMessage: "This promo code has expired." })
        })
        const wrapper = trackWrapper(await mountSuspended(CartPromoCodes, { props: baseProps() }))

        const input = wrapper.get('input[name="couponTextInput"]')
        await input.setValue("OLD")
        await wrapper.get("form").trigger("submit")

        await vi.waitFor(() => expect(wrapper.find('[role="alert"]').exists()).toBe(true))
        expect(input.attributes("aria-invalid")).toBe("true")
        expect(input.attributes("aria-describedby")).toBe(wrapper.get('[role="alert"]').attributes("id"))
        expect((wrapper.get("details").element as HTMLDetailsElement).open).toBe(true)
    })

    it("lists applied codes, removes one by code and leaves automatic promotions without a button", async () => {
        const loadCart = vi.spyOn(useCartStore(), "loadCart").mockResolvedValue(undefined)
        removeEndpoint.mockImplementation(async (event) => {
            expect(await readBody(event)).toEqual({ cartId: "cart_1", promo_codes: ["SAVE10"] })
            return { success: true }
        })
        const promotions = [
            { id: "promo_1", code: "SAVE10", application_method: { value: 10 } },
            { id: "promo_2", code: null, application_method: { value: 5 } }
        ]
        const wrapper = trackWrapper(await mountSuspended(CartPromoCodes, { props: baseProps({ promotions }) }))

        expect((wrapper.get("details").element as HTMLDetailsElement).open).toBe(true)
        expect(wrapper.findAll('[aria-label="Applied promotions"] li')).toHaveLength(2)
        const removeButtons = wrapper.findAll("button[aria-label^='Remove promotion']")
        expect(removeButtons.map((button) => button.attributes("aria-label"))).toEqual(["Remove promotion SAVE10"])

        await removeButtons[0]!.trigger("click")
        await vi.waitFor(() => expect(removeEndpoint).toHaveBeenCalled())
        await vi.waitFor(() => expect(loadCart).toHaveBeenCalled())
    })

    it("locks the field while disabled", async () => {
        const wrapper = trackWrapper(await mountSuspended(CartPromoCodes, { props: baseProps({ disabled: true }) }))

        await wrapper.get('input[name="couponTextInput"]').setValue("SAVE10")
        expect(wrapper.get('button[type="submit"]').attributes("disabled")).toBeDefined()
    })

    it("shows a percentage promotion as a percentage and a fixed one as money", async () => {
        const wrapper = trackWrapper(
            await mountSuspended(CartPromoCodes, {
                props: baseProps({
                    promotions: [
                        { id: "promo_1", code: "TENOFF", application_method: { value: 10, type: "percentage" } },
                        { id: "promo_2", code: "FIVER", application_method: { value: 5, type: "fixed" } }
                    ]
                })
            })
        )

        expect(wrapper.text()).toContain("10%")
        expect(wrapper.text()).toContain("€5.00")
        expect(wrapper.text()).not.toContain("€10.00")
    })
})
