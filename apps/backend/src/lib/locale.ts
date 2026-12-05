// Storefront locales that admin-managed content (homepage banners and SEO text, blog posts and
// categories) can be written for. Content with locale null is shown in every locale.
export const CONTENT_LOCALES = ["en", "lt"] as const;
export type ContentLocale = (typeof CONTENT_LOCALES)[number];
export const DEFAULT_CONTENT_LOCALE: ContentLocale = "en";

// Accepts "lt", "lt-LT" or "LT" (a `?locale=` value or Medusa's req.locale) and returns a supported locale.
export function normalizeContentLocale(value: unknown): ContentLocale {
  const locale = typeof value === "string" ? value.trim().slice(0, 2).toLowerCase() : "";
  return CONTENT_LOCALES.find((supported) => supported === locale) ?? DEFAULT_CONTENT_LOCALE;
}
