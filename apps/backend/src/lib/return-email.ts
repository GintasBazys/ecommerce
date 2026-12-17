import type { BigNumberValue } from "@medusajs/framework/types"
import type { Template } from "./email"
import type { ReturnEmailProps } from "./email-props"
import {
  EMAIL_ORDER_FIELDS,
  REFUNDED_FIELDS,
  type EmailItemQueryResult,
  type EmailMessage,
  type EmailOrderQueryResult,
  type RefundedQueryResult,
  greetingName,
  orderEmailLocale,
  itemDisplay,
  prefixFields,
  recipient,
  refundedTotal,
  toEmailOrder,
} from "./email-query"
import { type Nullable, present, toIso, toNumber } from "./query-values"
import { readReturnMetadata } from "./return-status"

// Builds the return emails (src/modules/resend/emails/return-*.tsx, props in email-props.ts) from the
// return and order src/workflows/send-return-notification.ts queries.

// Requested and received are sent from src/subscribers/, label and declined from the admin's return
// actions (src/workflows/review-return.ts).
export type ReturnEmailTemplate = Extract<Template, `return-${string}`>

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
  // The id lets the reason's translation be applied (src/workflows/send-return-notification.ts).
  "items.reason.id",
  "items.reason.label",
  "items.item.title",
  "items.item.product_title",
  "items.item.variant_title",
  "items.item.thumbnail",
  ...prefixFields("order", [...EMAIL_ORDER_FIELDS, ...REFUNDED_FIELDS]),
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
  order?: Nullable<EmailOrderQueryResult & RefundedQueryResult>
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
      locale: orderEmailLocale(order),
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
