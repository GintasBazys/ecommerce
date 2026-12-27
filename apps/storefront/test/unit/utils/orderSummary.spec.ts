import { describe, expect, it } from "vitest"

import { getOrderLinePrices, getOrderSummary } from "~/utils/orderSummary"

const sum = (rows: { amount: number }[]) => Math.round(rows.reduce((total, row) => total + row.amount, 0) * 100) / 100

describe("getOrderSummary", () => {
    it("lists rows that add up to the total when shipping and tax are paid", () => {
        // 100 of items and 10 shipping before 21% VAT, as Medusa's store API returns it.
        const { rows, total } = getOrderSummary({
            item_subtotal: 100,
            shipping_subtotal: 10,
            discount_subtotal: 0,
            tax_total: 23.1,
            total: 133.1,
            ...{ subtotal: 110, shipping_total: 12.1 }
        })

        expect(rows).toEqual([
            { labelKey: "cart.subtotal", amount: 100 },
            { labelKey: "cart.shipping", amount: 10 },
            { labelKey: "orders.tax", amount: 23.1 }
        ])
        expect(total).toBe(133.1)
        expect(sum(rows)).toBe(total)
    })

    it("still adds up with a discount, a gift card and a refund, which is not part of the total", () => {
        const { rows, total } = getOrderSummary({
            item_subtotal: 100,
            shipping_subtotal: 10,
            discount_subtotal: 20,
            tax_total: 18.9,
            // 108.90 less the gift card and the refund.
            total: 58.9,
            credit_lines: [
                { reference: "gift-card", amount: 30 },
                { reference: "Return", amount: 20 }
            ] as never
        })

        expect(rows.map((row) => row.labelKey)).toEqual(["cart.subtotal", "cart.shipping", "cart.discount", "orders.tax", "cart.credits.giftCards"])
        expect(total).toBeCloseTo(78.9)
        expect(sum(rows)).toBeCloseTo(total)
    })
})

describe("getOrderLinePrices", () => {
    it("shows the line before tax and discounts, matching its unit price", () => {
        expect(getOrderLinePrices({ quantity: 2, unit_price: 20, subtotal: 40 })).toEqual({ unit: 20, total: 40 })
        // Prices entered with tax included: the unit price is brought to the same basis.
        const { unit, total } = getOrderLinePrices({ quantity: 2, unit_price: 12.1, subtotal: 20, is_tax_inclusive: true, tax_lines: [{ rate: 21 }] })
        expect([unit, total]).toEqual([expect.closeTo(10), 20])
        expect(getOrderLinePrices({ quantity: 3, unit_price: 5 })).toEqual({ unit: 5, total: 15 })
    })

    it("keeps the unit price when units were returned, which Medusa takes out of the subtotal", () => {
        expect(getOrderLinePrices({ quantity: 2, unit_price: 25, subtotal: 25 })).toEqual({ unit: 25, total: 25 })
        expect(getOrderLinePrices({ quantity: 2, unit_price: 25, subtotal: 0 })).toEqual({ unit: 25, total: 0 })
    })
})
