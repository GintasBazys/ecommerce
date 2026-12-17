import { model } from "@medusajs/framework/utils";

// A record's URL handle in one locale, for records whose handle Medusa's Translation Module can't translate:
// products, product categories, blog posts and blog categories. The record's own handle (or slug) is the
// English one and is used in every locale that has no row here.
const LocalizedHandle = model
  .define("localized_handle", {
    id: model.id({ prefix: "lhdl" }).primaryKey(),
    entity_type: model.enum(["product", "product_category", "blog_post", "blog_category"]),
    entity_id: model.text(),
    // BCP 47 code, as the Translation Module stores it ("lt-LT").
    locale_code: model.text(),
    handle: model.text(),
  })
  .indexes([
    {
      // A handle names one record of its type in a locale.
      on: ["entity_type", "locale_code", "handle"],
      unique: true,
      name: "IDX_LOCALIZED_HANDLE_TYPE_LOCALE_HANDLE_UNIQUE",
    },
    {
      // A record has one handle per locale.
      on: ["entity_id", "locale_code"],
      unique: true,
      name: "IDX_LOCALIZED_HANDLE_ENTITY_LOCALE_UNIQUE",
    },
    {
      on: ["entity_type", "handle"],
      name: "IDX_LOCALIZED_HANDLE_TYPE_HANDLE",
    },
  ]);

export default LocalizedHandle;
