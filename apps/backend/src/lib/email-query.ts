import type { BigNumberValue, CreateNotificationDTO } from "@medusajs/framework/types"
import type { TemplateProps } from "../modules/resend/templates"
import type { Template } from "./email"
import type { EmailItem, EmailOrder } from "./email-props"
import { type Nullable, present, toNumber } from "./query-values"
import { type ShopLocale, toShopLocale } from "./locales"

// The Medusa side of the emails, shared by the builders in order-email.ts, return-email.ts and
// refund-email.ts: the order fields every email reads, and the message the send workflows create.

// One email to send: who to, which template, and that template's props. The builders return one of
// these, or null when there is nothing to send. Mapped per template, so a template can't be paired with
// another template's props. `idempotency_key` names what the email is about: Medusa and Resend send one email per
// key, so an event delivered twice does not email the customer twice.
export type EmailMessage<T extends Template = Template> = {
  [K in T]: { to: string; template: K; data: TemplateProps<K>; idempotency_key: string }
}[T]

// The notifications to create for a built email: none when the builder returned null.
export const toNotifications = (
  message: EmailMessage | null,
  extra: Pick<CreateNotificationDTO, "attachments"> = {}
): CreateNotificationDTO[] => (message ? [{ ...message, channel: "email", ...extra }] : [])

// The order fields every email queries: its number and currency, the recipient, the greeting name and
// the language the order was placed in (Medusa keeps the cart's `locale`). Prefix them with the path to
// the order, e.g. `order.`.
export const EMAIL_ORDER_FIELDS = ["id", "display_id", "email", "currency_code", "locale", "customer.first_name", "shipping_address.first_name"]

// The order's refunds so far, for the cancellation and refund emails (refundedTotal).
export const REFUNDED_FIELDS = ["payment_collections.refunded_amount"]
export type RefundedQueryResult = { payment_collections?: Nullable<Nullable<{ refunded_amount?: Nullable<BigNumberValue> }>[]> }

export const prefixFields = (prefix: string, fields: string[]) => fields.map((field) => `${prefix}.${field}`)

export type EmailOrderQueryResult = {
  id: string
  display_id?: Nullable<number>
  email?: Nullable<string>
  currency_code?: Nullable<string>
  locale?: Nullable<string>
  customer?: Nullable<{ first_name?: Nullable<string> }>
  shipping_address?: Nullable<{ first_name?: Nullable<string> }>
}

// The address to send to, or null when the order has none.
export const recipient = (order: Nullable<EmailOrderQueryResult>) => order?.email?.trim() || null

export const toEmailOrder = (order: EmailOrderQueryResult): EmailOrder => ({
  id: order.id,
  display_id: order.display_id ?? null,
  currency_code: order.currency_code || "eur",
})

// The language to write an order's emails in: the one it was placed in.
export const orderEmailLocale = (order: Pick<EmailOrderQueryResult, "locale">): ShopLocale => toShopLocale(order.locale)

export const greetingName = (order: EmailOrderQueryResult, to: string) =>
  order.customer?.first_name || order.shipping_address?.first_name || to.split("@")[0] || "there"

export const refundedTotal = (order: RefundedQueryResult) =>
  present(order.payment_collections).reduce((sum, collection) => sum + toNumber(collection.refunded_amount), 0)

// What the customer paid for the order, before any refunds.
export const PAID_FIELDS = ["payment_collections.captured_amount"]
export type PaidQueryResult = { payment_collections?: Nullable<Nullable<{ captured_amount?: Nullable<BigNumberValue> }>[]> }

export const paidTotal = (order: PaidQueryResult) =>
  present(order.payment_collections).reduce((sum, collection) => sum + toNumber(collection.captured_amount), 0)

// A queried order line item, as the item lists show it.
export type EmailItemQueryResult = {
  title?: Nullable<string>
  product_title?: Nullable<string>
  variant_title?: Nullable<string>
  thumbnail?: Nullable<string>
}

export const itemDisplay = (item: Nullable<EmailItemQueryResult>): Pick<EmailItem, "title" | "variant_title" | "thumbnail"> => ({
  title: item?.product_title || item?.title || "Item",
  variant_title: item?.variant_title || null,
  thumbnail: item?.thumbnail || null,
})
