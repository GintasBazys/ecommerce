import { model } from "@medusajs/framework/utils";

const BlogCategory = model
  .define("blog_category", {
    id: model.id().primaryKey(),
    name: model.text(),
    slug: model.text(),
    description: model.text().nullable(),
    is_active: model.boolean().default(true),
    // Storefront locale ("en", "lt"); null shows the category in every locale.
    locale: model.text().nullable(),
    sort_order: model.float().default(0),
  })
  .indexes([
    {
      on: ["slug"],
      unique: true,
      name: "IDX_BLOG_CATEGORY_SLUG_UNIQUE",
    },
    {
      on: ["locale"],
      name: "IDX_BLOG_CATEGORY_LOCALE",
    },
  ]);

export default BlogCategory;
