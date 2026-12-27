import type { BigNumberValue, OrderDTO, OrderLineItemDTO } from "@medusajs/types"

import { type CreditRow, getCreditRows, getRefundCreditTotal } from "~/utils/cartCredits"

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
// "subtotal" also has shipping in it, and its "shipping_total" and "discount_total" include tax. Refunds are left out
// of the total, so it stays what the order was placed for; pages list them on a row of their own below it.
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
        total: toAmount(order.total) + getRefundCreditTotal(order)
    }
}

// An order line's unit price and line total before tax and discounts, which add up to the summary's subtotal.
export function getOrderLinePrices(item: Pick<Partial<OrderLineItemDTO>, "quantity" | "subtotal" | "unit_price">): { unit: number; total: number } {
    const quantity = toAmount(item.quantity)
    const total = toAmount(item.subtotal ?? toAmount(item.unit_price) * quantity)

    return { unit: quantity > 0 ? total / quantity : toAmount(item.unit_price), total }
}
