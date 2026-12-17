import { describe, expect, it } from "vitest"

import { addToCartParams, lineItemToAnalyticsItem, lineItemsParams, purchaseParams } from "../../../app/utils/analytics"

const PERSONAL_KEYS = /email|name_first|first_name|last_name|address|phone|postal|customer/i

function keysOf(value: unknown): string[] {
    if (Array.isArray(value)) {
        return value.flatMap(keysOf)
    }
    if (value && typeof value === "object") {
        return Object.entries(value).flatMap(([key, inner]) => [key, ...keysOf(inner)])
    }
    return []
}

const line = {
    id: "item_1",
    product_id: "prod_1",
    variant_id: "variant_1",
    product_title: "Linen pants",
    variant_title: "M",
    quantity: 2,
    unit_price: 30,
    // After a 10% discount, tax included.
    total: 54,
    // Fields a cart line carries that must never reach analytics.
    metadata: { email: "shopper@example.com" }
}

describe("analytics payloads", () => {
    it("prices a line by its total over its quantity, so discounts and tax are in it", () => {
        expect(lineItemToAnalyticsItem(line)).toEqual({ item_id: "prod_1", item_name: "Linen pants", item_variant: "M", price: 27, quantity: 2 })
    })

    it("falls back to the unit price, and skips a line with no product or variant", () => {
        expect(lineItemToAnalyticsItem({ product_id: "prod_1", quantity: 1, unit_price: "19.99" })?.price).toBe(19.99)
        expect(lineItemToAnalyticsItem({ product_title: "Gift card", quantity: 1, total: 10 })).toBeNull()
    })

    it("uses the cart total as the value, or the items' sum without one", () => {
        expect(lineItemsParams("eur", [line], 59.9)).toMatchObject({ currency: "EUR", value: 59.9 })
        expect(lineItemsParams("eur", [line, { product_id: "prod_2", quantity: 3, total: 0.3 }])).toMatchObject({ value: 54.3 })
        expect(lineItemsParams("eur", undefined)).toEqual({ currency: "EUR", value: 0, items: [] })
    })

    it("prices an added variant with tax as the shop shows it", () => {
        const params = addToCartParams(
            "eur",
            { id: "prod_1", title: "Linen pants" },
            { id: "variant_1", title: "M", calculated_price: { calculated_amount: 40, calculated_amount_with_tax: 48.4 } },
            2
        )

        expect(params).toEqual({
            currency: "EUR",
            value: 96.8,
            items: [{ item_id: "prod_1", item_name: "Linen pants", item_variant: "M", price: 48.4, quantity: 2 }]
        })
        expect(addToCartParams("eur", null, { title: "M" }, 1)).toBeNull()
    })

    it("builds a purchase keyed by the order ID, with tax and shipping", () => {
        const params = purchaseParams(
            { id: "order_1", currency_code: "eur", total: 63.9, tax_total: 11.09, shipping_total: 4.9, items: [line] },
            "eur"
        )

        expect(params).toMatchObject({ transaction_id: "order_1", currency: "EUR", value: 63.9, tax: 11.09, shipping: 4.9 })
        expect(params.items).toHaveLength(1)
    })

    it("never carries personal data", () => {
        const payloads = [
            lineItemsParams("eur", [line]),
            purchaseParams({ id: "order_1", items: [line], total: 1 }, "eur"),
            addToCartParams("eur", { id: "prod_1", title: "Linen pants" }, { id: "variant_1" }, 1)
        ]

        expect(keysOf(payloads).filter((key) => PERSONAL_KEYS.test(key))).toEqual([])
        expect(JSON.stringify(payloads)).not.toContain("shopper@example.com")
    })
})
