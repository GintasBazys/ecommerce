import type { BigNumberValue } from "@medusajs/framework/types"
import { type EmailMessage, Templates } from "./email"
import { type EmailOrder, type EmailOrderQueryResult, greetingName, toEmailOrder } from "./return-email"
import { isLabelUrl, type Nullable, toIso, toNumber } from "./return-status"

// Data the order lifecycle emails (src/modules/resend/emails/order-*.tsx) are rendered from, built by
// the send-order-* workflows from the queried order or fulfillment.

// One line of an email's item list.
export type EmailItem = {
  id: string
  title: string
  variant_title: string | null
  thumbnail: string | null
  quantity: number
  product_handle: string | null
}

// An item with its line subtotal, for the emails that show prices (placed, cancelled).
export type PricedEmailItem = EmailItem & { total: number }

export type EmailOrderSummary = EmailOrder & { created_at: string | null }

export type EmailTotals = {
  subtotal: number
  shipping: number
  discount: number
  tax: number
  total: number
}

export type OrderPlacedEmailProps = {
  order: EmailOrderSummary
  customer_name: string
  items: PricedEmailItem[]
  totals: EmailTotals
  shipping_address: string[]
  shipping_method: string | null
}

// Fulfilled (packed), shipped and delivered: one fulfillment of the order.
export type FulfillmentEmailProps = {
  order: EmailOrderSummary
  customer_name: string
  items: EmailItem[]
  // Units of the order not in any fulfillment yet; they follow separately.
  remaining_quantity: number
  shipping_address: string[]
  shipping_method: string | null
  tracking: { number: string; url: string | null }[]
  // When the fulfillment was created, shipped or delivered, matching the email.
  date: string | null
}

export type OrderCanceledEmailProps = {
  order: EmailOrderSummary
  customer_name: string
  items: PricedEmailItem[]
  totals: EmailTotals
  date: string | null
}

type OrderItemQueryResult = {
  id: string
  title?: Nullable<string>
  product_title?: Nullable<string>
  variant_title?: Nullable<string>
  thumbnail?: Nullable<string>
  product_handle?: Nullable<string>
  quantity?: Nullable<BigNumberValue>
  subtotal?: Nullable<BigNumberValue>
  detail?: Nullable<{ fulfilled_quantity?: Nullable<BigNumberValue> }>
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
  items?: Nullable<Nullable<OrderItemQueryResult>[]>
  shipping_address?: Nullable<AddressQueryResult>
  shipping_methods?: Nullable<Nullable<{ name?: Nullable<string> }>[]>
}

export const ORDER_EMAIL_FIELDS = [
  "id",
  "display_id",
  "email",
  "currency_code",
  "created_at",
  "canceled_at",
  "no_notification",
  "item_subtotal",
  "shipping_subtotal",
  "discount_subtotal",
  "tax_total",
  "total",
  "items.id",
  "items.title",
  "items.product_title",
  "items.variant_title",
  "items.thumbnail",
  "items.product_handle",
  "items.quantity",
  "items.subtotal",
  "items.detail.fulfilled_quantity",
  "customer.first_name",
  "shipping_address.*",
  "shipping_methods.name",
]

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
  ...ORDER_EMAIL_FIELDS.map((field) => `order.${field}`),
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

// Each fulfillment email: its template and the fulfillment timestamp it is dated by.
export const FULFILLMENT_STAGES = {
  fulfilled: { template: Templates.ORDER_FULFILLED, date: (fulfillment: FulfillmentQueryResult) => fulfillment.created_at },
  shipped: { template: Templates.ORDER_SHIPPED, date: (fulfillment: FulfillmentQueryResult) => fulfillment.shipped_at },
  delivered: { template: Templates.ORDER_DELIVERED, date: (fulfillment: FulfillmentQueryResult) => fulfillment.delivered_at },
} as const

export type FulfillmentEmailStage = keyof typeof FULFILLMENT_STAGES

const present = <T>(values: Nullable<Nullable<T>[]>): T[] => (values ?? []).filter((value): value is T => Boolean(value))

const toSummary = (order: OrderEmailQueryResult): EmailOrderSummary => ({
  ...toEmailOrder(order),
  created_at: toIso(order.created_at),
})

const toTotals = (order: OrderEmailQueryResult): EmailTotals => ({
  subtotal: toNumber(order.item_subtotal),
  shipping: toNumber(order.shipping_subtotal),
  discount: toNumber(order.discount_subtotal),
  tax: toNumber(order.tax_total),
  total: toNumber(order.total),
})

const toEmailItem = (item: OrderItemQueryResult, quantity = toNumber(item.quantity)): EmailItem => ({
  id: item.id,
  title: item.product_title || item.title || "Item",
  variant_title: item.variant_title || null,
  thumbnail: item.thumbnail || null,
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

// The recipient, or null when the order has no email address.
const recipient = (order: Nullable<OrderEmailQueryResult>) => order?.email?.trim() || null

export function buildOrderPlacedEmail(order: OrderEmailQueryResult): EmailMessage<OrderPlacedEmailProps> | null {
  const to = recipient(order)
  if (!to) {
    return null
  }

  return {
    to,
    template: Templates.ORDER_PLACED,
    data: {
      order: toSummary(order),
      customer_name: greetingName(order, to),
      items: present(order.items).map(toPricedEmailItem),
      totals: toTotals(order),
      shipping_address: formatAddress(order.shipping_address),
      shipping_method: firstShippingMethod(order),
    },
  }
}

// Null when the order opted out of notifications, isn't linked (a return's fulfillment) or has no
// email address. The admin's "Send notification" toggle is checked by the subscribers.
export function buildFulfillmentEmail(fulfillment: FulfillmentQueryResult, stage: FulfillmentEmailStage): EmailMessage<FulfillmentEmailProps> | null {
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

  const remaining = present(order.items).reduce(
    (sum, item) => sum + Math.max(0, toNumber(item.quantity) - toNumber(item.detail?.fulfilled_quantity)),
    0
  )

  return {
    to,
    template: FULFILLMENT_STAGES[stage].template,
    data: {
      order: toSummary(order),
      customer_name: greetingName(order, to),
      items,
      remaining_quantity: remaining,
      shipping_address: formatAddress(order.shipping_address),
      shipping_method: fulfillment.shipping_option?.name || firstShippingMethod(order),
      tracking: present(fulfillment.labels).flatMap((label) => {
        const number = label.tracking_number?.trim()
        return number ? [{ number, url: isLabelUrl(label.tracking_url) ? label.tracking_url : null }] : []
      }),
      date: toIso(FULFILLMENT_STAGES[stage].date(fulfillment)),
    },
  }
}

export function buildOrderCanceledEmail(order: OrderEmailQueryResult): EmailMessage<OrderCanceledEmailProps> | null {
  const to = recipient(order)
  if (!to || order.no_notification) {
    return null
  }

  return {
    to,
    template: Templates.ORDER_CANCELED,
    data: {
      order: toSummary(order),
      customer_name: greetingName(order, to),
      items: present(order.items).map(toPricedEmailItem),
      totals: toTotals(order),
      date: toIso(order.canceled_at),
    },
  }
}
