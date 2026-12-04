import { model } from "@medusajs/framework/utils";

const AnnouncementMessage = model
  .define("announcement_message", {
    id: model.id().primaryKey(),
    message: model.text(),
    link_url: model.text().nullable(),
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
