import type { BigNumberValue } from "@medusajs/framework/types"
import { type Nullable, toNumber } from "./query-values"

// Gift cards and store credit (loyalty plugin) reach orders as credit lines that lower the total, each
// marked with what it came from. Keep in step with the storefront's app/utils/cartCredits.ts.
const GIFT_CARD_CREDIT_REFERENCE = "gift-card"
const STORE_CREDIT_REFERENCE = "store-credit"

export const CREDIT_LINE_FIELDS = ["credit_lines.reference", "credit_lines.amount"]

export type CreditLineQueryResult = Nullable<{ reference?: Nullable<string>; amount?: Nullable<BigNumberValue> }>

export type CreditTotals = { gift_cards: number; store_credit: number; refunds: number }

// What an order's credit lines took off its total. Every line that isn't a gift card or store credit is a refund: Medusa
// records those as credit lines too, marked with the refund's reason or "payment_collection".
export function creditTotals(lines: Nullable<CreditLineQueryResult[]>): CreditTotals {
  const totals: CreditTotals = { gift_cards: 0, store_credit: 0, refunds: 0 }
  for (const line of lines ?? []) {
    const kind = line?.reference === GIFT_CARD_CREDIT_REFERENCE ? "gift_cards" : line?.reference === STORE_CREDIT_REFERENCE ? "store_credit" : "refunds"
    totals[kind] += toNumber(line?.amount)
  }
  return totals
}
