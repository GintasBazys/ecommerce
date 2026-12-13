import { describe, expect, it } from "vitest"

import { planCartDelivery } from "~~/shared/shipping"

const standard = { id: "so_standard", type: { code: "standard" } }
const email = { id: "so_email", type: { code: "email-delivery" } }
const options = [standard, email]

const item = { is_giftcard: false, requires_shipping: true }
const giftCard = { is_giftcard: true, requires_shipping: true }

describe("planCartDelivery", () => {
    it("lets the customer pick a shipping option for items to ship, not email delivery", () => {
        expect(planCartDelivery([item], options, null)).toEqual({
            choosableOptions: [standard],
            emailDeliveryOption: null,
            isEmailDeliveryMissing: false,
            isReady: false,
            optionIds: []
        })
        expect(planCartDelivery([item], options, "so_standard")).toMatchObject({ isReady: true, optionIds: ["so_standard"] })
    })

    it("adds email delivery for gift cards, with nothing to pick for a cart of gift cards only", () => {
        expect(planCartDelivery([giftCard], options, "so_standard")).toEqual({
            choosableOptions: [],
            emailDeliveryOption: email,
            isEmailDeliveryMissing: false,
            isReady: true,
            optionIds: ["so_email"]
        })
    })

    it("needs both the picked option and email delivery for a mixed cart", () => {
        expect(planCartDelivery([item, giftCard, null], options, null)).toMatchObject({ isReady: false, optionIds: ["so_email"] })
        expect(planCartDelivery([item, giftCard], options, "so_standard")).toMatchObject({
            isReady: true,
            optionIds: ["so_standard", "so_email"]
        })
    })

    it("reports email delivery missing only once options have loaded", () => {
        expect(planCartDelivery([giftCard], [standard], null)).toMatchObject({ isEmailDeliveryMissing: true, isReady: false })
        expect(planCartDelivery([giftCard], [], null)).toMatchObject({ isEmailDeliveryMissing: false, isReady: false })
    })

    it("needs nothing for an empty cart or items that don't ship", () => {
        expect(planCartDelivery(undefined, options, null)).toMatchObject({ choosableOptions: [], isReady: true, optionIds: [] })
        expect(planCartDelivery([{ is_giftcard: false, requires_shipping: false }], options, "so_standard")).toMatchObject({
            choosableOptions: [],
            isReady: true,
            optionIds: []
        })
    })
})
