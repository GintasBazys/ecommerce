import type { BigNumberValue, OrderDTO, OrderLineItemDTO } from "@medusajs/types"

import { type CreditRow, getCreditRows, getCreditTotals, type WithCredits } from "~/utils/cartCredits"

type OrderAmounts = WithCredits & Partial<Pick<OrderDTO, "original_item_total" | "original_shipping_total" | "discount_total" | "tax_total">>
type OrderLine = Partial<Pick<OrderLineItemDTO, "quantity" | "unit_price" | "is_tax_inclusive" | "tax_lines" | "original_total">>

// labelKey is the row's message key in i18n/locales/*.json. Amounts that lower the total are negative.
export type OrderSummaryRow = {
    labelKey: "cart.subtotal" | "cart.shipping" | "cart.discount" | CreditRow["labelKey"]
    amount: number
}

const toAmount = (value: BigNumberValue | null | undefined): number => Number(value ?? 0) || 0

// The totals of an order, or of the cart at checkout, with tax included: rows that add up to the total, and the tax in it.
// Shipping is before its discount, which Medusa counts in "discount_total". Medusa takes returned items out of all of
// these, and records any refund beyond them as a credit line; those are left out here, since pages list refunds on a
// row of their own below the total.
export function getOrderSummary(order: OrderAmounts): { rows: OrderSummaryRow[]; tax: number; total: number } {
    const discount = toAmount(order.discount_total)

    return {
        rows: [
            { labelKey: "cart.subtotal", amount: toAmount(order.original_item_total) },
            ...(discount > 0 ? [{ labelKey: "cart.discount" as const, amount: -discount }] : []),
            { labelKey: "cart.shipping", amount: toAmount(order.original_shipping_total) },
            ...getCreditRows(order).map(({ labelKey, amount }) => ({ labelKey, amount: -amount }))
        ],
        tax: toAmount(order.tax_total),
        total: toAmount(order.total) + getCreditTotals(order).refunds
    }
}

// An order line's unit price and line total with tax, before discounts. The totals add up to the summary's subtotal, so
// returned units are not in them; the unit price stays what each unit was sold for.
export function getOrderLinePrices(item: OrderLine): { unit: number; total: number } {
    const addedTaxRate = item.is_tax_inclusive ? 0 : (item.tax_lines ?? []).reduce((sum, { rate }) => sum + toAmount(rate), 0)
    const unit = toAmount(item.unit_price) * (1 + addedTaxRate / 100)

    return { unit, total: toAmount(item.original_total ?? unit * toAmount(item.quantity)) }
}
