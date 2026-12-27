import { describe, expect, it } from "vitest"

import { getOrderLinePrices, getOrderSummary } from "~/utils/orderSummary"

const sum = (rows: { amount: number }[]) => Math.round(rows.reduce((total, row) => total + row.amount, 0) * 100) / 100

describe("getOrderSummary", () => {
    it("lists rows with tax that add up to the total when shipping and tax are paid", () => {
        // 100 of items and 10 shipping before 21% VAT, as Medusa's store API returns it.
        const { rows, tax, total } = getOrderSummary({
            original_item_total: 121,
            original_shipping_total: 12.1,
            discount_total: 0,
            tax_total: 23.1,
            total: 133.1,
            ...{ subtotal: 110, item_subtotal: 100 }
        })

        expect(rows).toEqual([
            { labelKey: "cart.subtotal", amount: 121 },
            { labelKey: "cart.shipping", amount: 12.1 }
        ])
        expect([tax, total]).toEqual([23.1, 133.1])
        expect(sum(rows)).toBe(total)
    })

    it("still adds up with a discount, a gift card and a refund, which is not part of the total", () => {
        const { rows, total } = getOrderSummary({
            original_item_total: 121,
            original_shipping_total: 12.1,
            discount_total: 24.2,
            tax_total: 18.9,
            // 108.90 less the gift card and the refund.
            total: 58.9,
            credit_lines: [
                { reference: "gift-card", amount: 30 },
                { reference: "Return", amount: 20 }
            ] as never
        })

        expect(rows.map((row) => row.labelKey)).toEqual(["cart.subtotal", "cart.discount", "cart.shipping", "cart.credits.giftCards"])
        expect(total).toBeCloseTo(78.9)
        expect(sum(rows)).toBeCloseTo(total)
    })
})

describe("getOrderLinePrices", () => {
    const tax_lines = [{ rate: 21 }] as never

    it("shows the line with tax and before discounts, matching its unit price", () => {
        expect(getOrderLinePrices({ quantity: 2, unit_price: 12.1, original_total: 24.2, is_tax_inclusive: true, tax_lines })).toEqual({ unit: 12.1, total: 24.2 })
        // Prices entered without tax: the unit price is brought to the same basis.
        expect(getOrderLinePrices({ quantity: 2, unit_price: 10, original_total: 24.2, is_tax_inclusive: false, tax_lines })).toEqual({
            unit: expect.closeTo(12.1),
            total: 24.2
        })
        expect(getOrderLinePrices({ quantity: 3, unit_price: 5 })).toEqual({ unit: 5, total: 15 })
    })

    it("keeps the unit price when units were returned, which Medusa takes out of the total", () => {
        expect(getOrderLinePrices({ quantity: 2, unit_price: 25, original_total: 25 })).toEqual({ unit: 25, total: 25 })
        expect(getOrderLinePrices({ quantity: 2, unit_price: 25, original_total: 0 })).toEqual({ unit: 25, total: 0 })
    })
})
