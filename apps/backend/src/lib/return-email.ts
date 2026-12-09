import type { BigNumberValue } from "@medusajs/framework/types"
import { MathBN } from "@medusajs/framework/utils"
import { readReturnMetadata } from "./return-status"

// Data the return emails (src/modules/resend/emails/return-*.tsx) are rendered from, built by
// src/workflows/send-return-notification.ts from the return and its order.

// Matches RETURN_WINDOW_DAYS in the storefront (apps/storefront/server/utils/returns.ts).
export const RETURN_WINDOW_DAYS = 30

export const RETURN_REQUESTED_TEMPLATE = "return-requested"
export const RETURN_RECEIVED_TEMPLATE = "return-received"
// Sent from the admin's return actions (src/workflows/review-return.ts).
export const RETURN_LABEL_TEMPLATE = "return-label"
export const RETURN_DECLINED_TEMPLATE = "return-declined"
export type ReturnEmailTemplate =
  | typeof RETURN_REQUESTED_TEMPLATE
  | typeof RETURN_RECEIVED_TEMPLATE
  | typeof RETURN_LABEL_TEMPLATE
  | typeof RETURN_DECLINED_TEMPLATE

export type ReturnEmailItem = {
  id: string
  title: string
  variant_title: string | null
  thumbnail: string | null
  quantity: number
  received_quantity: number
  damaged_quantity: number
  reason: string | null
  note: string | null
}

// The order as the return and refund emails show it.
export type EmailOrder = { id: string; display_id: number | null; currency_code: string }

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

export type Nullable<T> = T | null | undefined

// The order fields the email workflows query (with the customer and shipping names for the greeting).
export type EmailOrderQueryResult = {
  id: string
  display_id?: Nullable<number>
  email?: Nullable<string>
  currency_code?: Nullable<string>
  customer?: Nullable<{ first_name?: Nullable<string> }>
  shipping_address?: Nullable<{ first_name?: Nullable<string> }>
  payment_collections?: Nullable<Nullable<{ refunded_amount?: Nullable<BigNumberValue> }>[]>
}

// The subset of the queried return (see the workflow's fields) these helpers read.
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
      item?: Nullable<{
        title?: Nullable<string>
        product_title?: Nullable<string>
        variant_title?: Nullable<string>
        thumbnail?: Nullable<string>
      }>
    }>[]
  >
  order?: Nullable<EmailOrderQueryResult>
}

export const toNumber = (value: Nullable<BigNumberValue>): number => {
  if (value === null || value === undefined) {
    return 0
  }
  const parsed = MathBN.convert(value).toNumber()
  return Number.isFinite(parsed) ? parsed : 0
}

export const toIso = (value: Nullable<Date | string>) => (value ? new Date(value).toISOString() : null)

export const orderNumber = (order: EmailOrder) => order.display_id ?? order.id

export const toEmailOrder = (order: EmailOrderQueryResult): EmailOrder => ({
  id: order.id,
  display_id: order.display_id ?? null,
  currency_code: order.currency_code || "eur",
})

export const greetingName = (order: EmailOrderQueryResult, to: string) =>
  order.customer?.first_name || order.shipping_address?.first_name || to.split("@")[0] || "there"

export const refundedTotal = (order: EmailOrderQueryResult) =>
  (order.payment_collections ?? []).reduce((sum, collection) => sum + toNumber(collection?.refunded_amount), 0)

export function describeReceivedItem(item: ReturnEmailItem): string {
  const received = `Received ${item.received_quantity} of ${item.quantity}`
  return item.damaged_quantity > 0 ? `${received} • ${item.damaged_quantity} arrived damaged` : received
}

export function getReturnEmailSubject(template: string, data?: unknown): string {
  const order = (data as Partial<ReturnEmailProps> | undefined)?.order
  const suffix = order ? ` (order #${order.display_id ?? order.id})` : ""

  switch (template) {
    case RETURN_REQUESTED_TEMPLATE:
      return `We've received your return request${suffix}`
    case RETURN_LABEL_TEMPLATE:
      return `Your return label is ready${suffix}`
    case RETURN_DECLINED_TEMPLATE:
      return `About your return request${suffix}`
    default:
      return `Your return has arrived${suffix}`
  }
}

// The email address and template data for a return, or null when the order has no email to send to.
export function buildReturnEmail(orderReturn: ReturnQueryResult): { to: string; data: ReturnEmailProps } | null {
  const order = orderReturn.order
  const to = order?.email?.trim()
  if (!order || !to) {
    return null
  }

  const metadata = readReturnMetadata(orderReturn.metadata)

  return {
    to,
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
        items: (orderReturn.items ?? []).flatMap((item) =>
          item
            ? [
                {
                  id: item.id,
                  title: item.item?.product_title || item.item?.title || "Item",
                  variant_title: item.item?.variant_title || null,
                  thumbnail: item.item?.thumbnail || null,
                  quantity: toNumber(item.quantity),
                  received_quantity: toNumber(item.received_quantity),
                  damaged_quantity: toNumber(item.damaged_quantity),
                  reason: item.reason?.label || null,
                  note: item.note || null,
                },
              ]
            : []
        ),
      },
    },
  }
}
