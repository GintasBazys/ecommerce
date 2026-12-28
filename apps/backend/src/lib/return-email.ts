import type { BigNumberValue } from "@medusajs/framework/types"
import { type Template, Templates } from "./email"
import type { ReturnEmailProps } from "./email-props"
import {
  EMAIL_ORDER_FIELDS,
  type EmailItemQueryResult,
  type EmailMessage,
  type EmailOrderQueryResult,
  greetingName,
  orderEmailLocale,
  itemDisplay,
  prefixFields,
  recipient,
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
  ...prefixFields("order", [
    ...EMAIL_ORDER_FIELDS,
    "payment_collections.payments.refunds.amount",
    "payment_collections.payments.refunds.created_at",
  ]),
]

type RefundsQueryResult = {
  payment_collections?: Nullable<
    Nullable<{
      payments?: Nullable<Nullable<{ refunds?: Nullable<Nullable<{ amount?: Nullable<BigNumberValue>; created_at?: Nullable<Date | string> }>[]> }>[]>
    }>[]
  >
}

export type ReturnQueryResult = {
  id: string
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
  order?: Nullable<EmailOrderQueryResult & RefundsQueryResult>
}

// Refunded on the order since `since`. Refunds aren't linked to a return, and earlier ones were for something else.
const refundedSince = (order: RefundsQueryResult, since: Nullable<Date | string>) => {
  const from = since ? new Date(since).getTime() : 0
  return present(order.payment_collections)
    .flatMap((collection) => present(collection.payments).flatMap((payment) => present(payment.refunds)))
    .filter((refund) => new Date(refund.created_at ?? 0).getTime() >= from)
    .reduce((sum, refund) => sum + toNumber(refund.amount), 0)
}

// A return can arrive in several parcels, and staff can send another label or decline later, each with its own email.
function idempotencyKey(orderReturn: ReturnQueryResult, template: ReturnEmailTemplate) {
  const { label_sent_at, declined_at } = readReturnMetadata(orderReturn.metadata)
  const received = present(orderReturn.items).reduce((sum, item) => sum + toNumber(item.received_quantity) + toNumber(item.damaged_quantity), 0)
  const event = {
    [Templates.RETURN_REQUESTED]: undefined,
    [Templates.RETURN_RECEIVED]: received,
    [Templates.RETURN_LABEL]: label_sent_at,
    [Templates.RETURN_DECLINED]: declined_at,
  }[template]

  return [template, orderReturn.id, event].filter((part) => part !== undefined).join("/")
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
    idempotency_key: idempotencyKey(orderReturn, template),
    data: {
      order: toEmailOrder(order),
      customer_name: greetingName(order, to),
      locale: orderEmailLocale(order),
      refunded_total: refundedSince(order, orderReturn.requested_at),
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
