import { model } from "@medusajs/framework/utils";

// One message in the storefront's announcement bar. The message and link are translatable, like the homepage
// banners: `link_url` is a storefront path written in English, which the storefront turns into the shopper's
// language, so a translation only needs to change it to swap in a localized handle.
const AnnouncementMessage = model
  .define("announcement_message", {
    id: model.id().primaryKey(),
    message: model.text().translatable(),
    link_url: model.text().translatable().nullable(),
    is_active: model.boolean().default(true),
    starts_at: model.dateTime().nullable(),
    ends_at: model.dateTime().nullable(),
    sort_order: model.float().default(0),
  })
  .indexes([
    {
      on: ["is_active"],
      name: "IDX_ANNOUNCEMENT_MESSAGE_ACTIVE",
    },
    {
      on: ["sort_order"],
      name: "IDX_ANNOUNCEMENT_MESSAGE_SORT_ORDER",
    },
    {
      on: ["starts_at"],
      name: "IDX_ANNOUNCEMENT_MESSAGE_STARTS_AT",
    },
    {
      on: ["ends_at"],
      name: "IDX_ANNOUNCEMENT_MESSAGE_ENDS_AT",
    },
  ]);

export default AnnouncementMessage;
