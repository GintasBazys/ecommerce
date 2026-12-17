import { describe, expect, it } from "vitest"

import { getCreditRows, getGiftCardCodes, getStoreCreditTotal, isCartPaidByCredit } from "~/utils/cartCredits"

describe("cart credit helpers", () => {
    it("lists the applied gift card codes", () => {
        expect(getGiftCardCodes({ gift_cards: [{ code: "GIFT-A" }, null, { code: "" }] })).toEqual(["GIFT-A"])
        expect(getGiftCardCodes(null)).toEqual([])
    })

    it("splits credit lines into gift cards and store credit", () => {
        const value = {
            credit_lines: [
                { reference: "gift-card", amount: 20 },
                { reference: "gift-card", amount: 5 },
                { reference: "store-credit", amount: 12.5 },
                null
            ]
        }

        expect(getCreditRows(value)).toEqual([
            { labelKey: "cart.credits.giftCards", amount: 25 },
            { labelKey: "cart.credits.storeCredit", amount: 12.5 }
        ])
        expect(getStoreCreditTotal(value)).toBe(12.5)
        expect(getCreditRows(null)).toEqual([])
        expect(getCreditRows({ credit_lines: [{ reference: "store-credit", amount: 3 }] })).toEqual([{ labelKey: "cart.credits.storeCredit", amount: 3 }])
        expect(getStoreCreditTotal({})).toBe(0)
    })

    it("treats a cart as paid by credit only when credit brings its total to zero", () => {
        expect(isCartPaidByCredit({ credit_line_total: 26.21, total: 0 })).toBe(true)
        expect(isCartPaidByCredit({ credit_line_total: 30, total: 22.42 })).toBe(false)
        expect(isCartPaidByCredit({ credit_line_total: 0, total: 0 })).toBe(false)
        expect(isCartPaidByCredit(undefined)).toBe(false)
    })
})
