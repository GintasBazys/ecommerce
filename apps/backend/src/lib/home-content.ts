import sanitizeHtml from "sanitize-html";
import { isWithinSchedule } from "./schedule";

export const HOME_BANNER_PLACEMENTS = ["hero", "hero_side", "promo"] as const;
export type HomeBannerPlacement = (typeof HOME_BANNER_PLACEMENTS)[number];

export const HOME_CONTENT_LOCALES = ["en", "lt"] as const;
export const DEFAULT_HOME_CONTENT_LOCALE = "en";

export type HomeBannerRecord = {
  id: string;
  placement: HomeBannerPlacement;
  locale: string | null;
  title: string;
  subtitle: string | null;
  alt_text: string;
  link_url: string;
  image_url: string;
  mobile_image_url: string | null;
  is_active: boolean;
  starts_at: Date | string | null;
  ends_at: Date | string | null;
  sort_order: number;
};

export type HomeSeoBlockRecord = {
  locale: string;
  heading: string;
  content_html: string;
  is_active: boolean;
};

export type StoreHomeBanner = Pick<HomeBannerRecord, "id" | "title" | "subtitle" | "alt_text" | "link_url" | "image_url" | "mobile_image_url">;

export type StoreHomeContent = Record<HomeBannerPlacement, StoreHomeBanner[]> & {
  seo: { heading: string; content_html: string } | null;
};

// Accepts "lt", "lt-LT" or "LT" and returns a supported app locale.
export function normalizeHomeContentLocale(value: unknown): string {
  const locale = typeof value === "string" ? value.trim().slice(0, 2).toLowerCase() : "";
  return (HOME_CONTENT_LOCALES as readonly string[]).includes(locale) ? locale : DEFAULT_HOME_CONTENT_LOCALE;
}

// Picks the banners shown to a shopper: active, scheduled now, for this locale or for
// all locales. When a placement has nothing for the locale, the default locale's
// banners are used so a new language does not ship with an empty hero.
export function selectHomeContent(
  banners: HomeBannerRecord[],
  seoBlocks: HomeSeoBlockRecord[],
  locale: string,
  now: Date = new Date()
): StoreHomeContent {
  const live = banners
    .filter((banner) => banner.is_active && isWithinSchedule(now, banner.starts_at, banner.ends_at))
    .sort((a, b) => a.sort_order - b.sort_order);

  const pick = (placement: HomeBannerPlacement): StoreHomeBanner[] => {
    const forPlacement = live.filter((banner) => banner.placement === placement);
    const forLocale = forPlacement.filter((banner) => banner.locale === null || banner.locale === locale);
    const chosen =
      forLocale.some((banner) => banner.locale === locale) || locale === DEFAULT_HOME_CONTENT_LOCALE
        ? forLocale
        : forPlacement.filter((banner) => banner.locale === null || banner.locale === DEFAULT_HOME_CONTENT_LOCALE);

    return chosen.map(({ id, title, subtitle, alt_text, link_url, image_url, mobile_image_url }) => ({
      id,
      title,
      subtitle,
      alt_text,
      link_url,
      image_url,
      mobile_image_url,
    }));
  };

  const activeSeo = seoBlocks.filter((block) => block.is_active);
  const seo =
    activeSeo.find((block) => block.locale === locale) ?? activeSeo.find((block) => block.locale === DEFAULT_HOME_CONTENT_LOCALE) ?? null;

  return {
    hero: pick("hero"),
    hero_side: pick("hero_side"),
    promo: pick("promo"),
    seo: seo ? { heading: seo.heading, content_html: seo.content_html } : null,
  };
}

// The SEO text is rendered with v-html on the storefront, so only simple text markup survives.
export function sanitizeHomeSeoHtml(content: string): string {
  return sanitizeHtml(content, {
    allowedTags: ["h2", "h3", "p", "ul", "ol", "li", "a", "strong", "em", "br"],
    allowedAttributes: { a: ["href", "title"] },
    allowedSchemes: ["http", "https", "mailto"],
    allowProtocolRelative: false,
  });
}
