import type { BigNumberValue } from "@medusajs/framework/types"
import { MathBN } from "@medusajs/framework/utils"

type Nullable<T> = T | null | undefined

const toNumber = (value: Nullable<BigNumberValue>): number => {
  const parsed = value === null || value === undefined ? 0 : MathBN.convert(value).toNumber()
  return Number.isFinite(parsed) ? parsed : 0
}

// What this shop records on a return's metadata, on top of Medusa's own status (requested, received,
// canceled): staff sending the label or declining the request, or the customer canceling it.
export type ReturnMetadata = {
  label_url?: string
  label_sent_at?: string
  // The customer should hand the parcel to the carrier by then (RETURN_SHIP_BY_DAYS after the label).
  ship_by?: string
  declined_at?: string
  decline_reason?: string
  canceled_by_customer_at?: string
}

export const RETURN_SHIP_BY_DAYS = 14
const DAY_MS = 24 * 60 * 60 * 1000

export const shipByDate = (from: Date) => new Date(from.getTime() + RETURN_SHIP_BY_DAYS * DAY_MS).toISOString()

export function readReturnMetadata(metadata: Nullable<Record<string, unknown>>): ReturnMetadata {
  const value = metadata ?? {}
  const text = (key: keyof ReturnMetadata) => (typeof value[key] === "string" && value[key] ? (value[key] as string) : undefined)

  return {
    label_url: text("label_url"),
    label_sent_at: text("label_sent_at"),
    ship_by: text("ship_by"),
    declined_at: text("declined_at"),
    decline_reason: text("decline_reason"),
    canceled_by_customer_at: text("canceled_by_customer_at"),
  }
}

// Only http(s) links are emailed to customers as their return label.
export function isLabelUrl(value: unknown): value is string {
  if (typeof value !== "string") {
    return false
  }
  try {
    const url = new URL(value)
    return url.protocol === "https:" || url.protocol === "http:"
  } catch {
    return false
  }
}

type RefundOrder = {
  summary?: Nullable<{ pending_difference?: Nullable<BigNumberValue> }>
  payment_collections?: Nullable<
    Nullable<{
      payments?: Nullable<
        Nullable<{
          id: string
          captures?: Nullable<Nullable<{ amount?: Nullable<BigNumberValue> }>[]>
          refunds?: Nullable<Nullable<{ amount?: Nullable<BigNumberValue> }>[]>
        }>[]
      >
    }>[]
  >
}

// Rounds to cents, so float sums don't leave a refund of 0.0000001.
const cents = (amount: number) => Math.round(amount * 100) / 100

// What the shop owes the customer after a return was received (Medusa's negative pending difference),
// split over the order's payments by what each can still refund. Empty when nothing is owed, e.g.
// staff refunded before the parcel arrived.
export function getReturnRefunds(order: RefundOrder): { payment_id: string; amount: number }[] {
  let owed = cents(-toNumber(order.summary?.pending_difference))
  const refunds: { payment_id: string; amount: number }[] = []

  for (const collection of order.payment_collections ?? []) {
    for (const payment of collection?.payments ?? []) {
      if (!payment || owed <= 0) {
        continue
      }
      const sum = (entries: Nullable<Nullable<{ amount?: Nullable<BigNumberValue> }>[]>) =>
        (entries ?? []).reduce((total, entry) => total + toNumber(entry?.amount), 0)
      const refundable = cents(sum(payment.captures) - sum(payment.refunds))
      const amount = Math.min(owed, refundable)
      if (amount > 0) {
        refunds.push({ payment_id: payment.id, amount })
        owed = cents(owed - amount)
      }
    }
  }

  return refunds
}
