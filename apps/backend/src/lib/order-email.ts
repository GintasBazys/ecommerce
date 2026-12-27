import type { BigNumberValue } from "@medusajs/framework/types"
import { type Template, Templates } from "./email"
import type {
  EmailItem,
  EmailOrderSummary,
  EmailTotals,
  FulfillmentEmailProps,
  OrderCanceledEmailProps,
  OrderPlacedEmailProps,
  PricedEmailItem,
} from "./email-props"
import {
  EMAIL_ORDER_FIELDS,
  type EmailItemQueryResult,
  type EmailMessage,
  type EmailOrderQueryResult,
  REFUNDED_FIELDS,
  type RefundedQueryResult,
  greetingName,
  orderEmailLocale,
  itemDisplay,
  prefixFields,
  recipient,
  refundedTotal,
  toEmailOrder,
} from "./email-query"
import { CREDIT_LINE_FIELDS, type CreditLineQueryResult, creditTotals } from "./credit-lines"
import { type Nullable, present, toIso, toNumber } from "./query-values"
import { isHttpUrl } from "./http-url"

// Builds the order lifecycle emails (src/modules/resend/emails/order-*.tsx, props in email-props.ts)
// from the order or fulfillment the send-order-* and send-fulfillment workflows query.

type OrderItemQueryResult = EmailItemQueryResult & {
  id: string
  product_handle?: Nullable<string>
  quantity?: Nullable<BigNumberValue>
  subtotal?: Nullable<BigNumberValue>
  // Gift cards are emailed, never shipped.
  product?: Nullable<{ is_giftcard?: Nullable<boolean> }>
  detail?: Nullable<{
    fulfilled_quantity?: Nullable<BigNumberValue>
    shipped_quantity?: Nullable<BigNumberValue>
    delivered_quantity?: Nullable<BigNumberValue>
  }>
}

type AddressQueryResult = {
  first_name?: Nullable<string>
  last_name?: Nullable<string>
  company?: Nullable<string>
  address_1?: Nullable<string>
  address_2?: Nullable<string>
  postal_code?: Nullable<string>
  city?: Nullable<string>
  province?: Nullable<string>
  country_code?: Nullable<string>
}

// The order fields the order email workflows query (ORDER_EMAIL_FIELDS).
export type OrderEmailQueryResult = Omit<EmailOrderQueryResult, "shipping_address"> & {
  created_at?: Nullable<Date | string>
  canceled_at?: Nullable<Date | string>
  no_notification?: Nullable<boolean>
  item_subtotal?: Nullable<BigNumberValue>
  shipping_subtotal?: Nullable<BigNumberValue>
  discount_subtotal?: Nullable<BigNumberValue>
  tax_total?: Nullable<BigNumberValue>
  total?: Nullable<BigNumberValue>
  credit_lines?: Nullable<CreditLineQueryResult[]>
  items?: Nullable<Nullable<OrderItemQueryResult>[]>
  shipping_address?: Nullable<AddressQueryResult>
  shipping_methods?: Nullable<Nullable<{ name?: Nullable<string> }>[]>
}

export const ORDER_EMAIL_FIELDS = [
  ...EMAIL_ORDER_FIELDS,
  "created_at",
  "canceled_at",
  "no_notification",
  "item_subtotal",
  "shipping_subtotal",
  "discount_subtotal",
  "tax_total",
  "total",
  ...CREDIT_LINE_FIELDS,
  "items.id",
  "items.title",
  "items.product_title",
  "items.variant_title",
  "items.thumbnail",
  "items.product_handle",
  "items.quantity",
  "items.subtotal",
  "items.product.is_giftcard",
  "items.detail.fulfilled_quantity",
  "items.detail.shipped_quantity",
  "items.detail.delivered_quantity",
  "shipping_address.*",
  "shipping_methods.name",
]

// The cancellation email also shows what was refunded: Medusa's cancel refunds the payment without a refund event.
export const ORDER_CANCELED_EMAIL_FIELDS = [...ORDER_EMAIL_FIELDS, ...REFUNDED_FIELDS]
export type OrderCanceledEmailQueryResult = OrderEmailQueryResult & RefundedQueryResult

// The fulfillment fields the fulfilled, shipped and delivered workflows query, with its order.
export const FULFILLMENT_EMAIL_FIELDS = [
  "id",
  "created_at",
  "shipped_at",
  "delivered_at",
  "labels.tracking_number",
  "labels.tracking_url",
  "items.line_item_id",
  "items.title",
  "items.quantity",
  "shipping_option.name",
  ...prefixFields("order", ORDER_EMAIL_FIELDS),
]

export type FulfillmentQueryResult = {
  id: string
  created_at?: Nullable<Date | string>
  shipped_at?: Nullable<Date | string>
  delivered_at?: Nullable<Date | string>
  labels?: Nullable<Nullable<{ tracking_number?: Nullable<string>; tracking_url?: Nullable<string> }>[]>
  items?: Nullable<Nullable<{ line_item_id?: Nullable<string>; title?: Nullable<string>; quantity?: Nullable<BigNumberValue> }>[]>
  shipping_option?: Nullable<{ name?: Nullable<string> }>
  order?: Nullable<OrderEmailQueryResult>
}

// The fulfillment emails: packed, shipped and delivered.
export type FulfillmentEmailTemplate = Extract<Template, "order-fulfilled" | "order-shipped" | "order-delivered">

// For each email, the fulfillment timestamp it is dated by and the order item quantity that has
// reached its stage. Medusa updates those quantities before it emits the event, so they include this
// fulfillment.
const FULFILLMENT_STAGE = {
  [Templates.ORDER_FULFILLED]: { date: "created_at", done: "fulfilled_quantity" },
  [Templates.ORDER_SHIPPED]: { date: "shipped_at", done: "shipped_quantity" },
  [Templates.ORDER_DELIVERED]: { date: "delivered_at", done: "delivered_quantity" },
} as const satisfies Record<
  FulfillmentEmailTemplate,
  { date: keyof FulfillmentQueryResult; done: keyof NonNullable<OrderItemQueryResult["detail"]> }
>

const toSummary = (order: OrderEmailQueryResult): EmailOrderSummary => ({
  ...toEmailOrder(order),
  created_at: toIso(order.created_at),
})

const toTotals = (order: OrderEmailQueryResult): EmailTotals => {
  const credits = creditTotals(order.credit_lines)
  return {
    subtotal: toNumber(order.item_subtotal),
    shipping: toNumber(order.shipping_subtotal),
    discount: toNumber(order.discount_subtotal),
    tax: toNumber(order.tax_total),
    gift_cards: credits.gift_cards,
    store_credit: credits.store_credit,
    // Without the credit lines that refunds add.
    total: toNumber(order.total) + credits.refunds,
  }
}

const toEmailItem = (item: OrderItemQueryResult, quantity = toNumber(item.quantity)): EmailItem => ({
  id: item.id,
  ...itemDisplay(item),
  quantity,
  product_handle: item.product_handle || null,
})

const toPricedEmailItem = (item: OrderItemQueryResult): PricedEmailItem => ({ ...toEmailItem(item), total: toNumber(item.subtotal) })

// The shipping address as lines: name, company, street, postcode and city, region, country.
export function formatAddress(address: Nullable<AddressQueryResult>): string[] {
  if (!address) {
    return []
  }
  const name = [address.first_name, address.last_name].filter(Boolean).join(" ")
  const city = [address.postal_code, address.city].filter(Boolean).join(" ")
  return [name, address.company, address.address_1, address.address_2, city, address.province, address.country_code?.toUpperCase()]
    .map((line) => line?.trim())
    .filter((line): line is string => Boolean(line))
}

const firstShippingMethod = (order: OrderEmailQueryResult) => present(order.shipping_methods)[0]?.name || null

export function buildOrderPlacedEmail(
  order: OrderEmailQueryResult,
  { invoiceAttached }: { invoiceAttached: boolean }
): EmailMessage<typeof Templates.ORDER_PLACED> | null {
  const to = recipient(order)
  if (!to) {
    return null
  }

  return {
    to,
    template: Templates.ORDER_PLACED,
    idempotency_key: `${Templates.ORDER_PLACED}/${order.id}`,
    data: {
      order: toSummary(order),
      customer_name: greetingName(order, to),
      locale: orderEmailLocale(order),
      items: present(order.items).map(toPricedEmailItem),
      totals: toTotals(order),
      shipping_address: formatAddress(order.shipping_address),
      shipping_method: firstShippingMethod(order),
      invoice_attached: invoiceAttached,
    },
  }
}

// Null when the order opted out of notifications, isn't linked (a return's fulfillment) or has no
// email address. The admin's "Send notification" toggle is checked by the subscribers.
export function buildFulfillmentEmail(fulfillment: FulfillmentQueryResult, template: FulfillmentEmailTemplate): EmailMessage<FulfillmentEmailTemplate> | null {
  const order = fulfillment.order
  const to = recipient(order)
  if (!order || !to || order.no_notification) {
    return null
  }

  const orderItems = new Map(present(order.items).map((item) => [item.id, item]))
  const items = present(fulfillment.items).map((entry, index): EmailItem => {
    const orderItem = entry.line_item_id ? orderItems.get(entry.line_item_id) : undefined
    const quantity = toNumber(entry.quantity)
    return orderItem
      ? toEmailItem(orderItem, quantity)
      : { id: `${fulfillment.id}-${index}`, title: entry.title || "Item", variant_title: null, thumbnail: null, quantity, product_handle: null }
  })

  const stage = FULFILLMENT_STAGE[template]
  const remaining = present(order.items).filter((item) => !item.product?.is_giftcard).reduce(
    (sum, item) => sum + Math.max(0, toNumber(item.quantity) - toNumber(item.detail?.[stage.done])),
    0
  )

  return {
    to,
    template,
    idempotency_key: `${template}/${fulfillment.id}`,
    data: {
      order: toSummary(order),
      customer_name: greetingName(order, to),
      locale: orderEmailLocale(order),
      items,
      remaining_quantity: remaining,
      shipping_address: formatAddress(order.shipping_address),
      shipping_method: fulfillment.shipping_option?.name || firstShippingMethod(order),
      tracking: present(fulfillment.labels).flatMap((label) => {
        const number = label.tracking_number?.trim()
        return number ? [{ number, url: isHttpUrl(label.tracking_url) ? label.tracking_url : null }] : []
      }),
      date: toIso(fulfillment[stage.date]),
    },
  }
}

export function buildOrderCanceledEmail(order: OrderCanceledEmailQueryResult): EmailMessage<typeof Templates.ORDER_CANCELED> | null {
  const to = recipient(order)
  if (!to || order.no_notification) {
    return null
  }

  return {
    to,
    template: Templates.ORDER_CANCELED,
    idempotency_key: `${Templates.ORDER_CANCELED}/${order.id}`,
    data: {
      order: toSummary(order),
      customer_name: greetingName(order, to),
      locale: orderEmailLocale(order),
      items: present(order.items).map(toPricedEmailItem),
      totals: toTotals(order),
      refunded_total: refundedTotal(order),
      date: toIso(order.canceled_at),
    },
  }
}
