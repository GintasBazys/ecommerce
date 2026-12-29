/// <reference types="jest" />
import {
  countPostsByCategory,
  countWords,
  getBlogPostStats,
  sanitizeBlogContent,
  toStoreBlogPostSummary,
  toStoreBlogPost,
} from "../blog";

describe("blog helpers", () => {
  it("counts words in HTML and rounds reading time with a one-minute floor", () => {
    expect(countWords("<p>Hello <strong>bold</strong>&nbsp;world</p><ul><li>one</li></ul>")).toBe(4);
    expect(countWords(null)).toBe(0);
    expect(getBlogPostStats("")).toEqual({ word_count: 0, reading_minutes: 1 });
    expect(getBlogPostStats(`<p>${"word ".repeat(1000)}</p>`)).toEqual({ word_count: 1000, reading_minutes: 5 });
  });

  it("drops the article body from list items and adds its length", () => {
    const summary = toStoreBlogPostSummary({ id: "bp_1", title: "T", content_html: "<p>one two three</p>" });

    expect(summary).toEqual({ id: "bp_1", title: "T", reading_minutes: 1, word_count: 3 });
    expect(summary).not.toHaveProperty("content_html");
  });

  it("keeps the article body on a single post and adds its length", () => {
    expect(toStoreBlogPost({ id: "bp_1", content_html: "<p>one two</p>" })).toEqual({
      id: "bp_1",
      content_html: "<p>one two</p>",
      reading_minutes: 1,
      word_count: 2,
    });
  });

  it("cleans the body it is given, since a translated one was never cleaned", () => {
    expect(toStoreBlogPost({ content_html: '<p onclick="x()">vienas</p><script>alert(1)</script>' }).content_html).toBe("<p>vienas</p>");
  });

  it("counts published posts per category and ignores uncategorized ones", () => {
    const counts = countPostsByCategory([{ category_id: "a" }, { category_id: "a" }, { category_id: "b" }, { category_id: null }]);

    expect(Object.fromEntries(counts)).toEqual({ a: 2, b: 1 });
  });
});

describe("sanitizeBlogContent", () => {
  it("keeps article markup and images but drops scripts, handlers and unsafe links", () => {
    const html = sanitizeBlogContent(
      '<h2>Care</h2><p onclick="x()">Wash <a href=javascript:alert(1)>cold</a></p><img src="https://cdn.test/a.jpg" alt="Shirt" data-file-id="f1"><script>alert(1)</script>'
    );

    expect(html).toBe('<h2>Care</h2><p>Wash <a>cold</a></p><img src="https://cdn.test/a.jpg" alt="Shirt" data-file-id="f1" />');
  });
});
