import { model } from "@medusajs/framework/utils";

// The expandable SEO text near the homepage footer, one row per locale.
const HomeSeoBlock = model
  .define("home_seo_block", {
    id: model.id().primaryKey(),
    locale: model.text(),
    heading: model.text(),
    content_html: model.text(),
    is_active: model.boolean().default(true),
  })
  .indexes([{ on: ["locale"], unique: true, name: "IDX_HOME_SEO_BLOCK_LOCALE_UNIQUE" }]);

export default HomeSeoBlock;
