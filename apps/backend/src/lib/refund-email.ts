import type { BigNumberValue } from "@medusajs/framework/types"
import { Templates } from "./email"
import type { RefundEmailProps } from "./email-props"
import {
  EMAIL_ORDER_FIELDS,
  PAID_FIELDS,
  REFUNDED_FIELDS,
  type EmailMessage,
  type EmailOrderQueryResult,
  type PaidQueryResult,
  type RefundedQueryResult,
  greetingName,
  orderEmailLocale,
  paidTotal,
  prefixFields,
  recipient,
  refundedTotal,
  toEmailOrder,
} from "./email-query"
import { type Nullable, present, toIso, toNumber } from "./query-values"

// Builds the refund email (src/modules/resend/emails/order-refunded.tsx, props in email-props.ts) from
// the refunded payment and order src/workflows/send-refund-notification.ts queries.

export const REFUND_EMAIL_FIELDS = [
  "id",
  "refunds.id",
  "refunds.amount",
  "refunds.created_at",
  // The id lets the reason's translation be applied (src/workflows/send-refund-notification.ts).
  "refunds.refund_reason.id",
  "refunds.refund_reason.label",
  ...prefixFields("payment_collection.order", [...EMAIL_ORDER_FIELDS, ...PAID_FIELDS, ...REFUNDED_FIELDS]),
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
    order?: Nullable<EmailOrderQueryResult & PaidQueryResult & RefundedQueryResult>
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
    idempotency_key: `${Templates.ORDER_REFUNDED}/${refund.id}`,
    data: {
      order: toEmailOrder(order),
      paid_total: paidTotal(order),
      customer_name: greetingName(order, to),
      locale: orderEmailLocale(order),
      refund: { amount: toNumber(refund.amount), created_at: toIso(refund.created_at), reason: refund.refund_reason?.label || null },
      refunded_total: refundedTotal(order),
    },
  }
}
