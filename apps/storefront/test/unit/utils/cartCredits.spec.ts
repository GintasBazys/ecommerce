import { describe, expect, it } from "vitest"

import { getCreditRows, getCreditTotals, getGiftCardCodes, isCartPaidByCredit } from "~/utils/cartCredits"

describe("cart credit helpers", () => {
    it("lists the applied gift card codes", () => {
        expect(getGiftCardCodes({ gift_cards: [{ code: "GIFT-A" }, null, { code: "" }] })).toEqual(["GIFT-A"])
        expect(getGiftCardCodes(null)).toEqual([])
    })

    it("splits credit lines into gift cards, store credit and refunds", () => {
        const value = {
            credit_lines: [
                { reference: "gift-card", amount: 20 },
                { reference: "gift-card", amount: 5 },
                { reference: "store-credit", amount: 12.5 },
                { reference: "payment_collection", amount: 7 },
                null
            ]
        }

        expect(getCreditRows(value)).toEqual([
            { labelKey: "cart.credits.giftCards", amount: 25 },
            { labelKey: "cart.credits.storeCredit", amount: 12.5 }
        ])
        expect(getCreditTotals(value)).toEqual({ giftCards: 25, storeCredit: 12.5, refunds: 7 })
        expect(getCreditRows(null)).toEqual([])
        expect(getCreditRows({ credit_lines: [{ reference: "store-credit", amount: 3 }] })).toEqual([{ labelKey: "cart.credits.storeCredit", amount: 3 }])
        expect(getCreditTotals({})).toEqual({ giftCards: 0, storeCredit: 0, refunds: 0 })
    })

    it("treats a cart as paid by credit only when credit brings its total to zero", () => {
        expect(isCartPaidByCredit({ credit_line_total: 26.21, total: 0 })).toBe(true)
        expect(isCartPaidByCredit({ credit_line_total: 30, total: 22.42 })).toBe(false)
        expect(isCartPaidByCredit({ credit_line_total: 0, total: 0 })).toBe(false)
        expect(isCartPaidByCredit(undefined)).toBe(false)
    })
})
