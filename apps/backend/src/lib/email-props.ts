// The props of every email template (src/modules/resend/emails/), and the shapes they share. The
import type { ShopLocale } from "./locales"
// builders in order-email.ts, return-email.ts and refund-email.ts fill them from Medusa data; the
// subscribers fill the account and product ones. Types only, no Medusa imports: the templates and the
// React Email preview use them.


// The language an email is written in; English when left out. Every template's props have it.
type LocalizedEmailProps = { locale?: ShopLocale }

// The order an email is about.
export type EmailOrder = { id: string; display_id: number | null; currency_code: string }

export type EmailOrderSummary = EmailOrder & { created_at: string | null }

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

export type EmailTotals = {
  subtotal: number
  shipping: number
  discount: number
  tax: number
  // Paid with gift cards and store credit; the total is what is left after them.
  gift_cards: number
  store_credit: number
  total: number
}

export type OrderPlacedEmailProps = LocalizedEmailProps & {
  order: EmailOrderSummary
  customer_name: string
  items: PricedEmailItem[]
  totals: EmailTotals
  shipping_address: string[]
  shipping_method: string | null
  // False when the invoice PDF couldn't be made; the email then offers to send it.
  invoice_attached: boolean
}

// Fulfilled (packed), shipped and delivered: one fulfillment of the order.
export type FulfillmentEmailProps = LocalizedEmailProps & {
  order: EmailOrderSummary
  customer_name: string
  items: EmailItem[]
  // Units of the order not yet packed (packed email) or shipped (shipped email); they follow separately.
  remaining_quantity: number
  shipping_address: string[]
  shipping_method: string | null
  tracking: { number: string; url: string | null }[]
  // When the fulfillment was created, shipped or delivered, matching the email.
  date: string | null
}

export type OrderCanceledEmailProps = LocalizedEmailProps & {
  order: EmailOrderSummary
  customer_name: string
  items: PricedEmailItem[]
  totals: EmailTotals
  // Paid back when it was cancelled or before.
  refunded_total: number
  // Paid but not refunded. Medusa cancels an order even when the payment provider refuses the refund.
  refund_due: number
  // Gift card and store credit put back by the cancel.
  returned_credit: number
  date: string | null
}

export type ReturnEmailItem = Omit<EmailItem, "product_handle"> & {
  received_quantity: number
  damaged_quantity: number
  reason: string | null
  note: string | null
}

// Requested, received, label and declined.
export type ReturnEmailProps = LocalizedEmailProps & {
  order: EmailOrder
  customer_name: string
  // Refunded on the order since this return was requested, in its currency. Staff refund separately from
  // receiving a return, sometimes before the parcel arrives.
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

export type RefundEmailProps = LocalizedEmailProps & {
  order: EmailOrder
  // What the customer paid for the order, before any refunds.
  paid_total: number
  customer_name: string
  refund: { amount: number; created_at: string | null; reason: string | null }
  // All refunds on the order so far, this one included.
  refunded_total: number
}

export type CustomerWelcomeEmailProps = LocalizedEmailProps & { first_name?: string | null }
export type PasswordResetEmailProps = LocalizedEmailProps & { reset_url: string }
export type BackInStockEmailProps = LocalizedEmailProps & { product_title: string; variant_title: string; product_url: string }

// A gift card bought on an order (the loyalty plugin creates one per unit), as its email lists it.
export type EmailGiftCard = { code: string; value: number; currency_code: string; expires_at: string | null }

export type GiftCardEmailProps = LocalizedEmailProps & { order: EmailOrder; customer_name: string; gift_cards: EmailGiftCard[] }
