import { model } from "@medusajs/framework/utils";

// One promotional image shown on the storefront homepage. `locale` null means
// the banner is shown for every locale. An empty `image_file_id` marks an image that
// is not in Medusa file storage (a static storefront asset), so nothing is deleted with it.
const HomeBanner = model
  .define("home_banner", {
    id: model.id().primaryKey(),
    placement: model.enum(["hero", "hero_side", "promo"]),
    locale: model.text().nullable(),
    title: model.text(),
    subtitle: model.text().nullable(),
    alt_text: model.text(),
    link_url: model.text(),
    image_url: model.text(),
    image_file_id: model.text(),
    mobile_image_url: model.text().nullable(),
    mobile_image_file_id: model.text().nullable(),
    is_active: model.boolean().default(true),
    starts_at: model.dateTime().nullable(),
    ends_at: model.dateTime().nullable(),
    sort_order: model.float().default(0),
  })
  .indexes([
    { on: ["placement"], name: "IDX_HOME_BANNER_PLACEMENT" },
    { on: ["locale"], name: "IDX_HOME_BANNER_LOCALE" },
    { on: ["is_active"], name: "IDX_HOME_BANNER_ACTIVE" },
    { on: ["sort_order"], name: "IDX_HOME_BANNER_SORT_ORDER" },
  ]);

export default HomeBanner;
