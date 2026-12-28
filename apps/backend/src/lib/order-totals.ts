import type { BigNumberValue } from "@medusajs/framework/types"
import { CREDIT_LINE_FIELDS, type CreditLineQueryResult, creditTotals } from "./credit-lines"
import type { EmailTotals } from "./email-props"
import { type Nullable, toNumber } from "./query-values"

export const ORDER_TOTAL_FIELDS = ["item_subtotal", "shipping_subtotal", "discount_subtotal", "tax_total", "total", ...CREDIT_LINE_FIELDS]

export type OrderTotalsQueryResult = {
  item_subtotal?: Nullable<BigNumberValue>
  shipping_subtotal?: Nullable<BigNumberValue>
  discount_subtotal?: Nullable<BigNumberValue>
  tax_total?: Nullable<BigNumberValue>
  total?: Nullable<BigNumberValue>
  credit_lines?: Nullable<CreditLineQueryResult[]>
}

// An order's totals, as emails and the invoice list them: everything before tax, then the tax, less gift cards and
// store credit, which adds up to the total. Medusa's "subtotal" also has shipping in it, and its "shipping_total" and
// "discount_total" include tax.
export function orderTotals(order: OrderTotalsQueryResult): EmailTotals {
  const { refunds, ...credits } = creditTotals(order.credit_lines)
  return {
    subtotal: toNumber(order.item_subtotal),
    shipping: toNumber(order.shipping_subtotal),
    discount: toNumber(order.discount_subtotal),
    tax: toNumber(order.tax_total),
    ...credits,
    // Without the credit lines that refunds add.
    total: toNumber(order.total) + refunds,
  }
}
