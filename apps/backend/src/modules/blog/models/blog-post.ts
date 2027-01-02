import { model } from "@medusajs/framework/utils";

// Title, excerpt, body and byline are translatable through the Translation Module. Translations are saved outside the
// blog workflows, which clean the body, so the store route cleans it again (toStoreBlogPost in src/lib/blog.ts).
const BlogPost = model
  .define("blog_post", {
    id: model.id().primaryKey(),
    title: model.text().translatable(),
    slug: model.text(),
    excerpt: model.text().translatable().nullable(),
    content_html: model.text().translatable(),
    thumbnail: model.text().nullable(),
    thumbnail_file_id: model.text().nullable(),
    status: model.enum(["draft", "published", "archived"]).default("draft"),
    published_at: model.dateTime().nullable(),
    author_id: model.text().nullable(),
    // Byline shown on the storefront; author_id is kept for a future link to admin users.
    author_name: model.text().translatable().nullable(),
    category_id: model.text().nullable(),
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
      on: ["thumbnail_file_id"],
      name: "IDX_BLOG_POST_THUMBNAIL_FILE_ID",
    },
  ]);

export default BlogPost;
