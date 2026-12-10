import type { EmailOrder, ReturnEmailItem } from "./return-email"
import { getStorefrontUrl } from "./storefront-url"

// Nothing here may import Medusa packages: the templates import this file, and the React Email preview
// (`dev:email`) bundles them without Medusa's database drivers.
//
// Shared by the Resend provider (src/modules/resend/), the email templates and the subscribers and
// workflows that send them: template ids, formatting and the storefront links emails point to.

// Every email the Resend provider can render. Senders pass these as the notification's `template`.
export const Templates = {
  ORDER_PLACED: "order-placed",
  ORDER_FULFILLED: "order-fulfilled",
  ORDER_SHIPPED: "order-shipped",
  ORDER_DELIVERED: "order-delivered",
  ORDER_CANCELED: "order-canceled",
  PASSWORD_RESET: "password-reset",
  BACK_IN_STOCK: "back-in-stock",
  CUSTOMER_WELCOME: "customer-welcome",
  RETURN_REQUESTED: "return-requested",
  RETURN_RECEIVED: "return-received",
  RETURN_LABEL: "return-label",
  RETURN_DECLINED: "return-declined",
  ORDER_REFUNDED: "order-refunded",
} as const

export type Template = (typeof Templates)[keyof typeof Templates]

export const isTemplate = (value: string): value is Template => (Object.values(Templates) as string[]).includes(value)

export const STORE_NAME = "Medusa Commerce"

// Storefront wording (product page buy box, checkout), linked to /shipping and /returns.
export const DELIVERY_TEXT = "Standard delivery in 5–7 business days"
export const RETURNS_TEXT = "30-day returns"

export const formatPrice = (amount: number, currencyCode: string) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: currencyCode.toUpperCase() }).format(amount)

export const formatDate = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso)) : null

// The address customers can write to, shown in every email and used as its reply-to. SUPPORT_EMAIL,
// else the sending address.
export const getSupportEmail = () => process.env.SUPPORT_EMAIL?.trim() || process.env.RESEND_FROM_EMAIL?.trim() || null

const segment = (value: string) => encodeURIComponent(value)

// Storefront pages the emails link to (apps/storefront/app/pages).
export function getEmailLinks(storefrontUrl = getStorefrontUrl()) {
  return {
    shop: storefrontUrl,
    account: `${storefrontUrl}/account`,
    accountOrder: (orderId: string) => `${storefrontUrl}/account/orders/${segment(orderId)}`,
    orderStatus: (orderId: string) => `${storefrontUrl}/order-status/${segment(orderId)}`,
    orderStatusSearch: `${storefrontUrl}/order-status`,
    product: (handle: string) => `${storefrontUrl}/product/${segment(handle)}`,
    productReviews: (handle: string) => `${storefrontUrl}/product/${segment(handle)}#reviews`,
    returns: `${storefrontUrl}/returns`,
    shipping: `${storefrontUrl}/shipping`,
    contact: `${storefrontUrl}/contact`,
    privacy: `${storefrontUrl}/privacy`,
    resetPassword: (prefix: string, token: string, email: string) =>
      `${prefix}/reset-password?token=${segment(token)}&email=${segment(email)}`,
  }
}

export type EmailLinks = ReturnType<typeof getEmailLinks>

// Template data of the account and product emails. The order, return and refund emails have theirs in
// order-email.ts, return-email.ts and refund-email.ts.
export type CustomerWelcomeEmailProps = { first_name?: string | null; shop_url: string; account_url: string }
export type PasswordResetEmailProps = { reset_url: string }
export type BackInStockEmailProps = { product_title: string; variant_title: string; product_url: string }

// Days after delivery an item can be returned. Matches RETURN_WINDOW_DAYS in the storefront
// (apps/storefront/shared/returns.ts), which enforces it.
export const RETURN_WINDOW_DAYS = 30
// Days the customer has to hand a return to the carrier after we send the label.
export const RETURN_SHIP_BY_DAYS = 14

export const orderNumber = (order: EmailOrder) => order.display_id ?? order.id

// Line under each item in the requested, label and declined emails, e.g. "Qty 1 • Wrong size or fit".
export const describeRequestedItem = (item: ReturnEmailItem) => [`Qty ${item.quantity}`, item.reason].filter(Boolean).join(" • ")

export function describeReceivedItem(item: ReturnEmailItem): string {
  const received = `Received ${item.received_quantity} of ${item.quantity}`
  return item.damaged_quantity > 0 ? `${received} • ${item.damaged_quantity} arrived damaged` : received
}
