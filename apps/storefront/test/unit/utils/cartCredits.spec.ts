import { describe, expect, it } from "vitest"

import type { CartWithGiftCards } from "~/types/checkout"

import { getCreditRows, getGiftCardCodes, getStoreCreditTotal, isCartPaidByCredit } from "~/utils/cartCredits"

function cart(values: Record<string, unknown>): CartWithGiftCards {
    return values as unknown as CartWithGiftCards
}

describe("cart credit helpers", () => {
    it("lists the applied gift card codes", () => {
        expect(getGiftCardCodes(cart({ gift_cards: [{ code: "GIFT-A" }, null, { code: "" }] }))).toEqual(["GIFT-A"])
        expect(getGiftCardCodes(null)).toEqual([])
    })

    it("splits credit lines into gift cards and store credit", () => {
        const value = cart({
            credit_lines: [
                { reference: "gift-card", amount: 20 },
                { reference: "gift-card", amount: 5 },
                { reference: "store-credit", amount: 12.5 },
                null
            ]
        })

        expect(getCreditRows(value)).toEqual([
            { label: "Gift cards", amount: 25 },
            { label: "Store credit", amount: 12.5 }
        ])
        expect(getStoreCreditTotal(value)).toBe(12.5)
        expect(getCreditRows(null)).toEqual([])
        expect(getCreditRows(cart({ credit_lines: [{ reference: "store-credit", amount: 3 }] }))).toEqual([{ label: "Store credit", amount: 3 }])
        expect(getStoreCreditTotal(cart({}))).toBe(0)
    })

    it("treats a cart as paid by credit only when credit brings its total to zero", () => {
        expect(isCartPaidByCredit(cart({ credit_line_total: 26.21, total: 0 }))).toBe(true)
        expect(isCartPaidByCredit(cart({ credit_line_total: 30, total: 22.42 }))).toBe(false)
        expect(isCartPaidByCredit(cart({ credit_line_total: 0, total: 0 }))).toBe(false)
        expect(isCartPaidByCredit(undefined)).toBe(false)
    })
})
