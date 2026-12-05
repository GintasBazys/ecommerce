/// <reference types="jest" />
import {
  countPostsByCategory,
  countWords,
  getReadingMinutes,
  isBlogPostInLocale,
  normalizeBlogLocale,
  toStoreBlogPostSummary,
} from "../blog";

describe("blog helpers", () => {
  it("normalizes request locales to a supported one", () => {
    expect(normalizeBlogLocale("lt-LT")).toBe("lt");
    expect(normalizeBlogLocale("EN")).toBe("en");
    expect(normalizeBlogLocale("de")).toBe("en");
    expect(normalizeBlogLocale(undefined)).toBe("en");
  });

  it("counts words in HTML and rounds reading time with a one-minute floor", () => {
    expect(countWords("<p>Hello <strong>bold</strong>&nbsp;world</p><ul><li>one</li></ul>")).toBe(4);
    expect(countWords(null)).toBe(0);
    expect(getReadingMinutes("")).toBe(1);
    expect(getReadingMinutes(`<p>${"word ".repeat(1000)}</p>`)).toBe(5);
  });

  it("drops the article body from list items and adds its length", () => {
    const summary = toStoreBlogPostSummary({ id: "bp_1", title: "T", content_html: "<p>one two three</p>" });

    expect(summary).toEqual({ id: "bp_1", title: "T", reading_minutes: 1, word_count: 3 });
    expect(summary).not.toHaveProperty("content_html");
  });

  it("counts published posts per category and ignores uncategorized ones", () => {
    const counts = countPostsByCategory([{ category_id: "a" }, { category_id: "a" }, { category_id: "b" }, { category_id: null }]);

    expect(Object.fromEntries(counts)).toEqual({ a: 2, b: 1 });
  });

  it("shows posts in their own locale and shared posts everywhere", () => {
    expect(isBlogPostInLocale({ locale: "lt" }, "lt")).toBe(true);
    expect(isBlogPostInLocale({ locale: "lt" }, "en")).toBe(false);
    expect(isBlogPostInLocale({ locale: null }, "en")).toBe(true);
  });
});
