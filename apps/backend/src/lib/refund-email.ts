import type { BigNumberValue } from "@medusajs/framework/types"
import { Templates } from "./email"
import { type EmailOrder, type EmailOrderQueryResult, greetingName, orderNumber, refundedTotal, toEmailOrder } from "./return-email"
import { type Nullable, toIso, toNumber } from "./return-status"

// Data the refund email (src/modules/resend/emails/order-refunded.tsx) is rendered from, built by
// src/workflows/send-refund-notification.ts from the refunded payment and its order.

export const ORDER_REFUNDED_TEMPLATE = Templates.ORDER_REFUNDED

export type RefundEmailProps = {
  order: EmailOrder & { total: number }
  customer_name: string
  refund: { amount: number; created_at: string | null; reason: string | null }
  // All refunds on the order so far, this one included.
  refunded_total: number
}

// The subset of the queried payment (see the workflow's fields) these helpers read.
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

export function getRefundEmailSubject(data?: unknown): string {
  const order = (data as Partial<RefundEmailProps> | undefined)?.order
  return order ? `Your refund for order #${orderNumber(order)} is on its way` : "Your refund is on its way"
}

// The email address and template data for the payment's newest refund (the one just made), or null
// when there is no refund or no email to send to.
export function buildRefundEmail(payment: RefundQueryResult): { to: string; data: RefundEmailProps } | null {
  const order = payment.payment_collection?.order
  const to = order?.email?.trim()
  const refund = [...(payment.refunds ?? [])]
    .filter((entry) => entry !== null && entry !== undefined)
    .sort((a, b) => new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime())[0]

  if (!order || !to || !refund) {
    return null
  }

  return {
    to,
    data: {
      order: { ...toEmailOrder(order), total: toNumber(order.total) },
      customer_name: greetingName(order, to),
      refund: { amount: toNumber(refund.amount), created_at: toIso(refund.created_at), reason: refund.refund_reason?.label || null },
      refunded_total: refundedTotal(order),
    },
  }
}
