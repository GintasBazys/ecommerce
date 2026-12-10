import type { BigNumberValue, ReturnStatus } from "@medusajs/framework/types"
import { MathBN } from "@medusajs/framework/utils"

export type Nullable<T> = T | null | undefined

// Medusa quantities and amounts (numbers, numeric strings or BigNumber) as plain numbers; 0 when missing.
export const toNumber = (value: Nullable<BigNumberValue>): number => {
  const parsed = value === null || value === undefined ? 0 : MathBN.convert(value).toNumber()
  return Number.isFinite(parsed) ? parsed : 0
}

export const toIso = (value: Nullable<Date | string>) => (value ? new Date(value).toISOString() : null)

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

// Days after delivery an item can be returned. Matches RETURN_WINDOW_DAYS in the storefront
// (apps/storefront/shared/returns.ts), which enforces it.
export const RETURN_WINDOW_DAYS = 30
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

// One return as the storefront's order page shows it (GET /store/orders/:id/returns). Mirrors
// OrderReturnStatus in apps/storefront/shared/returns.ts.
export type StoreOrderReturn = {
  id: string
  display_id: number | null
  status: ReturnStatus
  requested_at: string | null
  received_at: string | null
  canceled_at: string | null
  label_url: string | null
  label_sent_at: string | null
  ship_by: string | null
  declined_at: string | null
  decline_reason: string | null
  canceled_by_customer: boolean
  items: { item_id: string; quantity: number; received_quantity: number }[]
}

// The queried return fields (see the store route) toStoreOrderReturns reads.
export type StoreReturnQueryResult = {
  id: string
  display_id?: Nullable<number>
  status: ReturnStatus
  requested_at?: Nullable<Date | string>
  received_at?: Nullable<Date | string>
  canceled_at?: Nullable<Date | string>
  metadata?: Nullable<Record<string, unknown>>
  items?: Nullable<Nullable<{ item_id: string; quantity?: Nullable<BigNumberValue>; received_quantity?: Nullable<BigNumberValue> }>[]>
}

// The order's returns with what happened to each, newest request first.
export function toStoreOrderReturns(returns: StoreReturnQueryResult[]): StoreOrderReturn[] {
  return returns
    .map((orderReturn) => {
      const metadata = readReturnMetadata(orderReturn.metadata)
      return {
        id: orderReturn.id,
        display_id: orderReturn.display_id ?? null,
        status: orderReturn.status,
        requested_at: toIso(orderReturn.requested_at),
        received_at: toIso(orderReturn.received_at),
        canceled_at: toIso(orderReturn.canceled_at),
        label_url: metadata.label_url ?? null,
        label_sent_at: metadata.label_sent_at ?? null,
        ship_by: metadata.ship_by ?? null,
        declined_at: metadata.declined_at ?? null,
        decline_reason: metadata.decline_reason ?? null,
        canceled_by_customer: Boolean(metadata.canceled_by_customer_at),
        items: (orderReturn.items ?? []).flatMap((item) =>
          item ? [{ item_id: item.item_id, quantity: toNumber(item.quantity), received_quantity: toNumber(item.received_quantity) }] : []
        ),
      }
    })
    .sort((a, b) => new Date(b.requested_at ?? 0).getTime() - new Date(a.requested_at ?? 0).getTime())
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
