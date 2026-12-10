import type { CreateNotificationDTO } from "@medusajs/framework/types"
import type { EmailOrder } from "./return-email"
import { getStorefrontUrl } from "./storefront-url"

// Nothing here may import Medusa packages: the templates import this file, and the React Email preview
// (`dev:email`) bundles them without Medusa's database drivers.
//
// Shared by the Resend provider (src/modules/resend/), the email templates and the workflows that send
// them: template ids, the message shape, formatting and the storefront links emails point to.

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

// One email to send: who to, which template, and the template's props. The email builders
// (src/lib/*-email.ts) return one of these, or null when there is nothing to send.
export type EmailMessage<Props> = { to: string; template: Template; data: Props }

// The notifications to create for a built email: none when the builder returned null.
export const toNotifications = (
  message: EmailMessage<Record<string, unknown>> | null,
  extra: Pick<CreateNotificationDTO, "attachments"> = {}
): CreateNotificationDTO[] => (message ? [{ ...message, channel: "email", ...extra }] : [])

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

export type EmailLinks = ReturnType<typeof getEmailLinks>

// The reset page of the storefront (customers) or the admin (users), under `origin`.
export const resetPasswordUrl = (origin: string, token: string, email: string) =>
  `${origin}/reset-password?token=${segment(token)}&email=${segment(email)}`

// Template data of the account and product emails. The order, return and refund emails have theirs in
// order-email.ts, return-email.ts and refund-email.ts.
export type CustomerWelcomeEmailProps = { first_name?: string | null; shop_url: string; account_url: string }
export type PasswordResetEmailProps = { reset_url: string }
export type BackInStockEmailProps = { product_title: string; variant_title: string; product_url: string }

export const orderNumber = (order: EmailOrder) => order.display_id ?? order.id

