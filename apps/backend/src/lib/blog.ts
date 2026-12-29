import sanitizeHtml from "sanitize-html";

const WORDS_PER_MINUTE = 200;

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

type BlogPostStats = {
  word_count: number;
  reading_minutes: number;
};

// Article length for the storefront's reading time, with a one-minute floor.
export function getBlogPostStats(html: string | null | undefined): BlogPostStats {
  const word_count = countWords(html);

  return { word_count, reading_minutes: Math.max(1, Math.round(word_count / WORDS_PER_MINUTE)) };
}

type BlogPostWithContent = {
  content_html?: string | null;
};

// A post for its article page, with its length. The body is cleaned here as well as when it is saved, because its
// translations are saved by Medusa's own routes.
export function toStoreBlogPost<T extends BlogPostWithContent>(post: T): T & BlogPostStats {
  const content_html = post.content_html && sanitizeBlogContent(post.content_html);

  return { ...post, content_html, ...getBlogPostStats(content_html) };
}

// List responses drop the article body and carry its length instead.
export function toStoreBlogPostSummary<T extends BlogPostWithContent>(post: T): Omit<T, "content_html"> & BlogPostStats {
  const { content_html, ...summary } = post;

  return { ...summary, ...getBlogPostStats(content_html) };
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

// Admin-authored post HTML is rendered with v-html on the storefront, so it is cleaned on every write and every read.
export function sanitizeBlogContent(content: string): string {
  return sanitizeHtml(content, {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, "img"],
    allowedAttributes: {
      ...sanitizeHtml.defaults.allowedAttributes,
      img: ["src", "alt", "title", "width", "height", "data-file-id"],
    },
    allowedSchemes: ["http", "https"],
  });
}
