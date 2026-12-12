import { describe, expect, it } from "vitest"

import { getCartDeliveryNeeds, isEmailDeliveryOption } from "~~/shared/shipping"

describe("getCartDeliveryNeeds", () => {
    it("separates items to ship from gift cards", () => {
        expect(getCartDeliveryNeeds([{ is_giftcard: false, requires_shipping: true }])).toEqual({ needsShipping: true, hasGiftCards: false })
        expect(getCartDeliveryNeeds([{ is_giftcard: true, requires_shipping: true }])).toEqual({ needsShipping: false, hasGiftCards: true })
        expect(getCartDeliveryNeeds([{ is_giftcard: true }, { is_giftcard: false }, null])).toEqual({ needsShipping: true, hasGiftCards: true })
    })

    it("needs nothing for an empty cart or items that don't ship", () => {
        expect(getCartDeliveryNeeds(undefined)).toEqual({ needsShipping: false, hasGiftCards: false })
        expect(getCartDeliveryNeeds([{ is_giftcard: false, requires_shipping: false }])).toEqual({ needsShipping: false, hasGiftCards: false })
    })
})

describe("isEmailDeliveryOption", () => {
    it("matches the email delivery type code only", () => {
        expect(isEmailDeliveryOption({ type: { code: "email-delivery" } })).toBe(true)
        expect(isEmailDeliveryOption({ type: { code: "standard" } })).toBe(false)
        expect(isEmailDeliveryOption({})).toBe(false)
    })
})
