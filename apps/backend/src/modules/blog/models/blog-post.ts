import { model } from "@medusajs/framework/utils";

const BlogPost = model
  .define("blog_post", {
    id: model.id().primaryKey(),
    title: model.text(),
    slug: model.text(),
    excerpt: model.text().nullable(),
    content_html: model.text(),
    thumbnail: model.text().nullable(),
    thumbnail_file_id: model.text().nullable(),
    status: model.enum(["draft", "published", "archived"]).default("draft"),
    published_at: model.dateTime().nullable(),
    author_id: model.text().nullable(),
    // Byline shown on the storefront; author_id is kept for a future link to admin users.
    author_name: model.text().nullable(),
    category_id: model.text().nullable(),
    // Storefront locale ("en", "lt"); null shows the post in every locale.
    locale: model.text().nullable(),
  })
  .indexes([
    {
      on: ["slug"],
      unique: true,
      name: "IDX_BLOG_POST_SLUG_UNIQUE",
    },
    {
      on: ["status"],
      name: "IDX_BLOG_POST_STATUS",
    },
    {
      on: ["published_at"],
      name: "IDX_BLOG_POST_PUBLISHED_AT",
    },
    {
      on: ["category_id"],
      name: "IDX_BLOG_POST_CATEGORY_ID",
    },
    {
      on: ["locale"],
      name: "IDX_BLOG_POST_LOCALE",
    },
    {
      on: ["thumbnail_file_id"],
      name: "IDX_BLOG_POST_THUMBNAIL_FILE_ID",
    },
  ]);

export default BlogPost;
