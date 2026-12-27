import type { EmailOrder } from "./email-props"
import { getStorefrontUrl } from "./storefront-url"
import { SHOP_LANGUAGES, type ShopLocale } from "./locales"
import { SHOP_TIME_ZONE } from "./time-zone"

// Nothing here may import Medusa packages: the templates import this file, and the React Email preview
// (`dev:email`) bundles them without Medusa's database drivers.
//
// Shared by the email templates (src/modules/resend/) and the code that sends them: template ids,
// formatting and the storefront links emails point to, in the email's language. The templates' props
// are in email-props.ts and their words in email-text.ts.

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
  GIFT_CARD: "gift-card",
} as const

export type Template = (typeof Templates)[keyof typeof Templates]

export const orderNumber = (order: EmailOrder) => order.display_id ?? order.id

export const formatPrice = (amount: number, currencyCode: string, locale: ShopLocale = "en") =>
  new Intl.NumberFormat(SHOP_LANGUAGES[locale], { style: "currency", currency: currencyCode.toUpperCase() }).format(amount)

export const formatDate = (iso: string | null | undefined, locale: ShopLocale = "en") =>
  iso
    ? new Intl.DateTimeFormat(SHOP_LANGUAGES[locale], { day: "numeric", month: "long", year: "numeric", timeZone: SHOP_TIME_ZONE }).format(new Date(iso))
    : null

// The address customers can write to, shown in every email: SUPPORT_EMAIL, else the sending address
// (without a display name, as in "Shop <shop@example.com>"). Replies go to SUPPORT_EMAIL through the
// provider's reply_to (medusa-config.ts) and the restock job.
export const getSupportEmail = () => {
  const from = process.env.RESEND_FROM_EMAIL?.trim()
  return process.env.SUPPORT_EMAIL?.trim() || from?.match(/<([^>]+)>/)?.[1]?.trim() || from || null
}

const segment = (value: string) => encodeURIComponent(value)

// The storefront pages emails link to, by language. English pages are the page files' routes
// (apps/storefront/app/pages); Lithuanian ones are under /lt with the paths in apps/storefront/i18n/pages.ts.
// A storefront unit test (test/unit/shared/backend-contract.spec.ts) checks both against the storefront.
export const PAGE_PATHS: Record<ShopLocale, Record<"account" | "accountOrders" | "orderStatus" | "product" | "returns" | "shipping" | "contact" | "privacy" | "resetPassword", string>> = {
  en: {
    account: "/account",
    accountOrders: "/account/orders",
    orderStatus: "/order-status",
    product: "/product",
    returns: "/returns",
    shipping: "/shipping",
    contact: "/contact",
    privacy: "/privacy",
    resetPassword: "/reset-password",
  },
  lt: {
    account: "/lt/paskyra",
    accountOrders: "/lt/paskyra/uzsakymai",
    orderStatus: "/lt/uzsakymo-busena",
    // A product's English handle redirects to its Lithuanian one there.
    product: "/lt/preke",
    returns: "/lt/grazinimas",
    shipping: "/lt/pristatymas",
    contact: "/lt/kontaktai",
    privacy: "/lt/privatumo-politika",
    resetPassword: "/lt/slaptazodzio-atkurimas",
  },
}

// Storefront pages the emails link to, in the email's language.
export function getEmailLinks(locale: ShopLocale = "en", storefrontUrl = getStorefrontUrl()) {
  const paths = PAGE_PATHS[locale]
  return {
    shop: locale === "en" ? storefrontUrl : `${storefrontUrl}/${locale}`,
    account: `${storefrontUrl}${paths.account}`,
    accountOrder: (orderId: string) => `${storefrontUrl}${paths.accountOrders}/${segment(orderId)}`,
    orderStatus: (orderId: string) => `${storefrontUrl}${paths.orderStatus}/${segment(orderId)}`,
    orderStatusSearch: `${storefrontUrl}${paths.orderStatus}`,
    product: (handle: string) => `${storefrontUrl}${paths.product}/${segment(handle)}`,
    productReviews: (handle: string) => `${storefrontUrl}${paths.product}/${segment(handle)}#reviews`,
    returns: `${storefrontUrl}${paths.returns}`,
    shipping: `${storefrontUrl}${paths.shipping}`,
    contact: `${storefrontUrl}${paths.contact}`,
    privacy: `${storefrontUrl}${paths.privacy}`,
  }
}

// The storefront's product page path in `locale`, for links built outside the templates (back in stock).
export const productPagePath = (handle: string, locale: ShopLocale = "en") => `${PAGE_PATHS[locale].product}/${segment(handle)}`

// The reset page of the storefront (customers, in their language) or the admin (users, `locale` left
// out), under `origin`.
export const resetPasswordUrl = (origin: string, token: string, email: string, locale: ShopLocale = "en") =>
  `${origin}${PAGE_PATHS[locale].resetPassword}?token=${segment(token)}&email=${segment(email)}`
