import { model } from "@medusajs/framework/utils";

// One promotional image shown on the storefront homepage. An empty `image_file_id` marks an image that
// is not in Medusa file storage (a static storefront asset), so nothing is deleted with it.
// Text, link and images are translatable. `link_url` is a storefront path written in English, which the
// storefront turns into the shopper's language; a translation keeps that form and only swaps in the
// localized handle ("/category/dzemperiai"), so the link skips a redirect.
const HomeBanner = model
  .define("home_banner", {
    id: model.id().primaryKey(),
    placement: model.enum(["hero", "hero_side", "promo"]),
    title: model.text().translatable(),
    subtitle: model.text().translatable().nullable(),
    alt_text: model.text().translatable(),
    link_url: model.text().translatable(),
    image_url: model.text().translatable(),
    image_file_id: model.text(),
    mobile_image_url: model.text().translatable().nullable(),
    mobile_image_file_id: model.text().nullable(),
    is_active: model.boolean().default(true),
    starts_at: model.dateTime().nullable(),
    ends_at: model.dateTime().nullable(),
    sort_order: model.float().default(0),
  })
  .indexes([
    { on: ["placement"], name: "IDX_HOME_BANNER_PLACEMENT" },
    { on: ["is_active"], name: "IDX_HOME_BANNER_ACTIVE" },
    { on: ["sort_order"], name: "IDX_HOME_BANNER_SORT_ORDER" },
  ]);

export default HomeBanner;
