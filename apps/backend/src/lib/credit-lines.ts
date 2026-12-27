import type { BigNumberValue } from "@medusajs/framework/types"
import { type Nullable, toNumber } from "./query-values"

// Gift cards and store credit (loyalty plugin) reach orders as credit lines that lower the total, each
// marked with what it came from. Keep in step with the storefront's app/utils/cartCredits.ts.
const GIFT_CARD_CREDIT_REFERENCE = "gift-card"
const STORE_CREDIT_REFERENCE = "store-credit"

export const CREDIT_LINE_FIELDS = ["credit_lines.reference", "credit_lines.amount"]

export type CreditLineQueryResult = Nullable<{ reference?: Nullable<string>; amount?: Nullable<BigNumberValue> }>

// What refunds took off an order's total. Medusa also records most refunds as credit lines, marked with the refund's
// reason or "payment_collection"; adding them back gives the total the order was placed for.
export const refundCredits = (lines: Nullable<CreditLineQueryResult[]>): number =>
  (lines ?? []).reduce(
    (total, line) => (line?.reference === GIFT_CARD_CREDIT_REFERENCE || line?.reference === STORE_CREDIT_REFERENCE ? total : total + toNumber(line?.amount)),
    0
  )

export type CreditTotals = { gift_cards: number; store_credit: number }

// What gift cards and store credit paid towards an order.
export function creditTotals(lines: Nullable<CreditLineQueryResult[]>): CreditTotals {
  const sum = (reference: string) =>
    Math.max(0, (lines ?? []).reduce((total, line) => (line?.reference === reference ? total + toNumber(line.amount) : total), 0))

  return { gift_cards: sum(GIFT_CARD_CREDIT_REFERENCE), store_credit: sum(STORE_CREDIT_REFERENCE) }
}
