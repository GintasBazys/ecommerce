import { HOME_CONTENT_LOCALES, normalizeHomeContentLocale } from "./home-content";

// Blog posts and categories use the same storefront locales as the homepage content.
export const BLOG_LOCALES = HOME_CONTENT_LOCALES;

const WORDS_PER_MINUTE = 200;

// Accepts "lt", "lt-LT" or "LT" and returns a supported locale (default "en").
export function normalizeBlogLocale(value: unknown): string {
  return normalizeHomeContentLocale(value);
}

// Admin input: a supported locale, or null for "every locale". Unknown values are rejected by the validators.
export function isBlogLocale(value: unknown): value is (typeof BLOG_LOCALES)[number] {
  return typeof value === "string" && (BLOG_LOCALES as readonly string[]).includes(value);
}

// Records for a locale, plus those shared by every locale (locale null).
export function blogLocaleFilter(locale: string) {
  return { $or: [{ locale }, { locale: null }] };
}

export function countWords(html: string | null | undefined): number {
  if (!html) {
    return 0;
  }

  const text = html
    .replace(/<[^>]*>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .trim();

  return text ? text.split(/\s+/).length : 0;
}

export function getReadingMinutes(html: string | null | undefined): number {
  return Math.max(1, Math.round(countWords(html) / WORDS_PER_MINUTE));
}

type BlogPostWithContent = {
  content_html?: string | null;
};

// List responses drop the article body and carry its length instead, so the storefront can show a reading time.
export function toStoreBlogPostSummary<T extends BlogPostWithContent>(post: T): Omit<T, "content_html"> & {
  reading_minutes: number;
  word_count: number;
} {
  const { content_html, ...summary } = post;

  return {
    ...summary,
    reading_minutes: getReadingMinutes(content_html),
    word_count: countWords(content_html),
  };
}

export function withStoreBlogPostStats<T extends BlogPostWithContent>(post: T): T & { reading_minutes: number; word_count: number } {
  return {
    ...post,
    reading_minutes: getReadingMinutes(post.content_html),
    word_count: countWords(post.content_html),
  };
}

// Published post count per category id.
export function countPostsByCategory(posts: { category_id?: string | null }[]): Map<string, number> {
  const counts = new Map<string, number>();

  for (const post of posts) {
    if (post.category_id) {
      counts.set(post.category_id, (counts.get(post.category_id) ?? 0) + 1);
    }
  }

  return counts;
}

// A post is visible in a locale when it belongs to it or to every locale.
export function isBlogPostInLocale(post: { locale?: string | null }, locale: string): boolean {
  return !post.locale || post.locale === locale;
}
