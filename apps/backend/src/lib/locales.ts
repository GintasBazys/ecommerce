// The shop's languages, the same list as the storefront's (apps/storefront/shared/locales.ts; a storefront unit
// test checks they match). `code` is the storefront's URL prefix and keys each language's email and invoice
// text; `language` is the Medusa locale code, also used for Intl formatting. The first is the default: every
// record's own text and handle are written in it, and anything else is a translation. No Medusa imports, since
// the email templates import this through email-text.ts and the React Email preview bundles them.
export const SHOP_LOCALES = [
  { code: "en", language: "en-US" },
  { code: "lt", language: "lt-LT" },
] as const

export type ShopLocale = (typeof SHOP_LOCALES)[number]["code"]
export type ShopLanguage = (typeof SHOP_LOCALES)[number]["language"]

export const DEFAULT_SHOP_LOCALE = SHOP_LOCALES[0]

export const languageOf = (code: ShopLocale): ShopLanguage => SHOP_LOCALES.find((locale) => locale.code === code)!.language

// A Medusa locale code ("lt-LT") as one of the shop's languages, matched on its language part; the default for
// anything else.
export function toShopLocale(language: string | null | undefined): ShopLocale {
  const prefix = language?.trim().toLowerCase().split("-")[0]
  return SHOP_LOCALES.find((locale) => locale.code === prefix)?.code ?? DEFAULT_SHOP_LOCALE.code
}
