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

// The admin-editable banner columns: what the admin routes write and what compensation restores.
export type HomeBannerFields = {
  placement: HomeBannerPlacement;
  locale?: string | null;
  title: string;
  subtitle?: string | null;
  alt_text: string;
  link_url: string;
  image_url: string;
  image_file_id: string;
  mobile_image_url?: string | null;
  mobile_image_file_id?: string | null;
  is_active?: boolean;
  starts_at?: Date | null;
  ends_at?: Date | null;
  sort_order?: number;
};

type StoredHomeBanner = Required<HomeBannerFields> & { id: string };

export function toHomeBannerFields(banner: StoredHomeBanner): Required<HomeBannerFields> {
  return {
    placement: banner.placement,
    locale: banner.locale,
    title: banner.title,
    subtitle: banner.subtitle,
    alt_text: banner.alt_text,
    link_url: banner.link_url,
    image_url: banner.image_url,
    image_file_id: banner.image_file_id,
    mobile_image_url: banner.mobile_image_url,
    mobile_image_file_id: banner.mobile_image_file_id,
    is_active: banner.is_active,
    starts_at: banner.starts_at,
    ends_at: banner.ends_at,
    sort_order: banner.sort_order,
  };
}

// Ids of the banner's images in Medusa file storage; static storefront assets have none.
export function getHomeBannerFileIds(banner: Pick<HomeBannerFields, "image_file_id" | "mobile_image_file_id">): string[] {
  return [banner.image_file_id, banner.mobile_image_file_id].filter((fileId): fileId is string => Boolean(fileId));
}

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
    const hasOwnBanners = forPlacement.some((banner) => banner.locale === locale);
    const shownLocale = hasOwnBanners ? locale : DEFAULT_HOME_CONTENT_LOCALE;

    return forPlacement
      .filter((banner) => banner.locale === null || banner.locale === shownLocale)
      .map(({ id, title, subtitle, alt_text, link_url, image_url, mobile_image_url }) => ({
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
