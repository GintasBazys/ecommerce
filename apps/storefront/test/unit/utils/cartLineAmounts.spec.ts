import { describe, expect, it } from "vitest"

import type { CartLineItemDTO } from "@medusajs/types"

import { getCartLineAmounts } from "~/utils/cartLineAmounts"

function line(fields: Record<string, unknown>): CartLineItemDTO {
    return { id: "item_1", quantity: 2, ...fields } as unknown as CartLineItemDTO
}

describe("getCartLineAmounts", () => {
    it("uses the saved line totals for the saved quantity", () => {
        expect(getCartLineAmounts(line({ total: 2420, subtotal: 2000 }))).toEqual({ amountWithTax: 2420, amountWithoutTax: 2000 })
    })

    it("scales the saved per-unit amounts to a draft quantity", () => {
        expect(getCartLineAmounts(line({ total: 2420, subtotal: 2000 }), 3)).toEqual({ amountWithTax: 3630, amountWithoutTax: 3000 })
    })

    it("falls back to the unit price and tax total when line totals are missing", () => {
        expect(getCartLineAmounts(line({ unit_price: 1210, tax_total: 420 }))).toEqual({ amountWithTax: 2420, amountWithoutTax: 2000 })
    })
})
