import { getStorefrontUrl } from "./storefront-url"

// Nothing here may import Medusa packages: the templates import this file, and the React Email preview
// (`dev:email`) bundles them without Medusa's database drivers.
//
// Shared by the email templates (src/modules/resend/) and the code that sends them: template ids, the
// shapes every email shows (order, item), formatting and the storefront links emails point to.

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

// The order an email is about.
export type EmailOrder = { id: string; display_id: number | null; currency_code: string }

// One line of an email's item list.
export type EmailItem = {
  id: string
  title: string
  variant_title: string | null
  thumbnail: string | null
  quantity: number
  product_handle: string | null
}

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
  }
}

// The reset page of the storefront (customers) or the admin (users), under `origin`.
export const resetPasswordUrl = (origin: string, token: string, email: string) =>
  `${origin}/reset-password?token=${segment(token)}&email=${segment(email)}`

// Template data of the account and product emails. The order, return and refund emails have theirs in
// order-email.ts, return-email.ts and refund-email.ts.
export type CustomerWelcomeEmailProps = { first_name?: string | null }
export type PasswordResetEmailProps = { reset_url: string }
export type BackInStockEmailProps = { product_title: string; variant_title: string; product_url: string }

export const orderNumber = (order: EmailOrder) => order.display_id ?? order.id

