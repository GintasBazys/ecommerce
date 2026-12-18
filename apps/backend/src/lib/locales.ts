// The shop's languages, the same record as the storefront's (apps/storefront/shared/locales.ts; a storefront unit
// test checks they match): each locale code (the storefront's URL prefix, which also keys email and invoice text)
// and its language tag, Medusa's locale code and the Intl locale emails and invoices format with, as the storefront
// does. The default's text and handles are every record's own; other languages are translations. No Medusa
// imports, since the email templates import this and the React Email preview bundles them.
export const SHOP_LANGUAGES = { en: "en-US", lt: "lt-LT" } as const

export type ShopLocale = keyof typeof SHOP_LANGUAGES
export type ShopLanguage = (typeof SHOP_LANGUAGES)[ShopLocale]

// The locale codes in order, default first (Object.keys widens them to string).
export const SHOP_LOCALES = Object.keys(SHOP_LANGUAGES) as ShopLocale[]

export const DEFAULT_SHOP_LOCALE = "en" satisfies ShopLocale
export const DEFAULT_SHOP_LANGUAGE = SHOP_LANGUAGES[DEFAULT_SHOP_LOCALE]

// A Medusa locale code ("lt-LT") as one of the shop's locales, matched on its language part; the default for
// anything else.
export function toShopLocale(language: string | null | undefined): ShopLocale {
  const prefix = language?.trim().toLowerCase().split("-")[0]
  return SHOP_LOCALES.find((code) => code === prefix) ?? DEFAULT_SHOP_LOCALE
}
