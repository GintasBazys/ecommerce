import type { BigNumberValue } from "@medusajs/framework/types"
import type { EmailItem, EmailOrder, Template } from "./email"
import {
  EMAIL_ORDER_FIELDS,
  type EmailItemQueryResult,
  type EmailMessage,
  type EmailOrderQueryResult,
  greetingName,
  itemDisplay,
  prefixFields,
  recipient,
  refundedTotal,
  toEmailOrder,
} from "./email-query"
import { type Nullable, present, toIso, toNumber } from "./query-values"
import { readReturnMetadata } from "./return-status"

// Data the return emails (src/modules/resend/emails/return-*.tsx) are rendered from, built by
// src/workflows/send-return-notification.ts from the return and its order.

// Requested and received are sent from src/subscribers/, label and declined from the admin's return
// actions (src/workflows/review-return.ts).
export type ReturnEmailTemplate = Extract<Template, `return-${string}`>

export type ReturnEmailItem = Omit<EmailItem, "product_handle"> & {
  received_quantity: number
  damaged_quantity: number
  reason: string | null
  note: string | null
}

export type ReturnEmailProps = {
  order: EmailOrder
  customer_name: string
  // Refunded on the order so far, in its currency. Staff refund separately from receiving a return,
  // sometimes before the parcel arrives.
  refunded_total: number
  return: {
    display_id: number | null
    requested_at: string | null
    received_at: string | null
    label_url: string | null
    ship_by: string | null
    decline_reason: string | null
    items: ReturnEmailItem[]
  }
}

export const RETURN_EMAIL_FIELDS = [
  "id",
  "display_id",
  "requested_at",
  "received_at",
  "metadata",
  "items.id",
  "items.quantity",
  "items.received_quantity",
  "items.damaged_quantity",
  "items.note",
  "items.reason.label",
  "items.item.title",
  "items.item.product_title",
  "items.item.variant_title",
  "items.item.thumbnail",
  ...prefixFields("order", EMAIL_ORDER_FIELDS),
]

export type ReturnQueryResult = {
  display_id?: Nullable<number>
  requested_at?: Nullable<Date | string>
  received_at?: Nullable<Date | string>
  metadata?: Nullable<Record<string, unknown>>
  items?: Nullable<
    Nullable<{
      id: string
      quantity?: Nullable<BigNumberValue>
      received_quantity?: Nullable<BigNumberValue>
      damaged_quantity?: Nullable<BigNumberValue>
      note?: Nullable<string>
      reason?: Nullable<{ label?: Nullable<string> }>
      item?: Nullable<EmailItemQueryResult>
    }>[]
  >
  order?: Nullable<EmailOrderQueryResult>
}

// The email about a return, or null when the order has no email address to send to.
export function buildReturnEmail(orderReturn: ReturnQueryResult, template: ReturnEmailTemplate): EmailMessage<ReturnEmailTemplate> | null {
  const order = orderReturn.order
  const to = recipient(order)
  if (!order || !to) {
    return null
  }

  const metadata = readReturnMetadata(orderReturn.metadata)

  return {
    to,
    template,
    data: {
      order: toEmailOrder(order),
      customer_name: greetingName(order, to),
      refunded_total: refundedTotal(order),
      return: {
        display_id: orderReturn.display_id ?? null,
        requested_at: toIso(orderReturn.requested_at),
        received_at: toIso(orderReturn.received_at),
        label_url: metadata.label_url ?? null,
        ship_by: metadata.ship_by ?? null,
        decline_reason: metadata.decline_reason ?? null,
        items: present(orderReturn.items).map((item) => ({
          id: item.id,
          ...itemDisplay(item.item),
          quantity: toNumber(item.quantity),
          received_quantity: toNumber(item.received_quantity),
          damaged_quantity: toNumber(item.damaged_quantity),
          reason: item.reason?.label || null,
          note: item.note || null,
        })),
      },
    },
  }
}
