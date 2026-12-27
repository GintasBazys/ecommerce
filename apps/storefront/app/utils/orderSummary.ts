import type { BigNumberValue, OrderDTO, OrderLineItemDTO } from "@medusajs/types"

import { type CreditRow, getCreditRows, getCreditTotals } from "~/utils/cartCredits"

type Amount = BigNumberValue | null | undefined
type OrderAmounts = Pick<Partial<OrderDTO>, "credit_lines"> & {
    item_subtotal?: Amount
    shipping_subtotal?: Amount
    discount_subtotal?: Amount
    tax_total?: Amount
    total?: Amount
}

// labelKey is the row's message key in i18n/locales/*.json. Amounts that lower the total are negative.
export type OrderSummaryRow = {
    labelKey: "cart.subtotal" | "cart.shipping" | "cart.discount" | "orders.tax" | CreditRow["labelKey"]
    amount: number
}

const toAmount = (value: Amount): number => Number(value ?? 0) || 0

// A placed order's totals, as rows that add up to its total: everything before tax, then the tax. Medusa's
// "subtotal" also has shipping in it, and its "shipping_total" and "discount_total" include tax. Medusa takes returned
// items out of all of these, and records any refund beyond them as a credit line; those are left out here, since pages
// list refunds on a row of their own below the total.
export function getOrderSummary(order: OrderAmounts): { rows: OrderSummaryRow[]; total: number } {
    const discount = toAmount(order.discount_subtotal)

    return {
        rows: [
            { labelKey: "cart.subtotal", amount: toAmount(order.item_subtotal) },
            { labelKey: "cart.shipping", amount: toAmount(order.shipping_subtotal) },
            ...(discount > 0 ? [{ labelKey: "cart.discount" as const, amount: -discount }] : []),
            { labelKey: "orders.tax", amount: toAmount(order.tax_total) },
            ...getCreditRows(order).map(({ labelKey, amount }) => ({ labelKey, amount: -amount }))
        ],
        total: toAmount(order.total) + getCreditTotals(order).refunds
    }
}

type OrderLine = Pick<Partial<OrderLineItemDTO>, "quantity" | "subtotal" | "unit_price" | "is_tax_inclusive"> & {
    tax_lines?: { rate: number }[] | null
}

// An order line's unit price and line total before tax and discounts. The totals add up to the summary's subtotal, so
// returned units are not in them; the unit price stays what each unit was sold for.
export function getOrderLinePrices(item: OrderLine): { unit: number; total: number } {
    const taxRate = item.is_tax_inclusive ? (item.tax_lines ?? []).reduce((sum, { rate }) => sum + rate, 0) : 0
    const unit = toAmount(item.unit_price) / (1 + taxRate / 100)

    return { unit, total: toAmount(item.subtotal ?? unit * toAmount(item.quantity)) }
}
