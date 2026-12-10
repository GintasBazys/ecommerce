import type { BigNumberValue } from "@medusajs/framework/types"
import { type EmailOrder, Templates } from "./email"
import {
  EMAIL_ORDER_FIELDS,
  type EmailMessage,
  type EmailOrderQueryResult,
  greetingName,
  prefixFields,
  recipient,
  refundedTotal,
  toEmailOrder,
} from "./email-query"
import { type Nullable, present, toIso, toNumber } from "./query-values"

// Data the refund email (src/modules/resend/emails/order-refunded.tsx) is rendered from, built by
// src/workflows/send-refund-notification.ts from the refunded payment and its order.

export type RefundEmailProps = {
  order: EmailOrder & { total: number }
  customer_name: string
  refund: { amount: number; created_at: string | null; reason: string | null }
  // All refunds on the order so far, this one included.
  refunded_total: number
}

export const REFUND_EMAIL_FIELDS = [
  "id",
  "refunds.id",
  "refunds.amount",
  "refunds.created_at",
  "refunds.refund_reason.label",
  "payment_collection.order.total",
  ...prefixFields("payment_collection.order", EMAIL_ORDER_FIELDS),
]

export type RefundQueryResult = {
  refunds?: Nullable<
    Nullable<{
      id: string
      amount?: Nullable<BigNumberValue>
      created_at?: Nullable<Date | string>
      refund_reason?: Nullable<{ label?: Nullable<string> }>
    }>[]
  >
  payment_collection?: Nullable<{
    order?: Nullable<EmailOrderQueryResult & { total?: Nullable<BigNumberValue> }>
  }>
}

// The email about the payment's newest refund (the one just made), or null when there is no refund or
// no email address to send to.
export function buildRefundEmail(payment: RefundQueryResult): EmailMessage<typeof Templates.ORDER_REFUNDED> | null {
  const order = payment.payment_collection?.order
  const to = recipient(order)
  const refund = present(payment.refunds).sort((a, b) => new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime())[0]

  if (!order || !to || !refund) {
    return null
  }

  return {
    to,
    template: Templates.ORDER_REFUNDED,
    data: {
      order: { ...toEmailOrder(order), total: toNumber(order.total) },
      customer_name: greetingName(order, to),
      refund: { amount: toNumber(refund.amount), created_at: toIso(refund.created_at), reason: refund.refund_reason?.label || null },
      refunded_total: refundedTotal(order),
    },
  }
}
