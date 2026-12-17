import { model } from "@medusajs/framework/utils";

// The expandable SEO text near the homepage footer; the storefront shows the first active row.
const HomeSeoBlock = model
  .define("home_seo_block", {
    id: model.id().primaryKey(),
    heading: model.text().translatable(),
    content_html: model.text().translatable(),
    is_active: model.boolean().default(true),
  });

export default HomeSeoBlock;
