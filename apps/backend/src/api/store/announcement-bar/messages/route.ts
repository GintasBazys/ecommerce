import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { applyTranslations } from "@medusajs/framework/utils";
import { ANNOUNCEMENT_BAR_MODULE } from "../../../../modules/announcement-bar";
import AnnouncementBarModuleService from "../../../../modules/announcement-bar/service";
import { isWithinSchedule } from "../../../../lib/schedule";
import { isShopLink } from "../../../../lib/shop-link";

// The messages shown now, in the request's locale where translated.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const announcementBarModuleService: AnnouncementBarModuleService = req.scope.resolve(ANNOUNCEMENT_BAR_MODULE);
  const now = new Date();

  const announcementMessages = await announcementBarModuleService.listAnnouncementMessages(
    {
      is_active: true,
    },
    {
      order: {
        sort_order: "ASC",
        created_at: "ASC",
      },
    }
  );

  const activeMessages = announcementMessages.filter((message) =>
    isWithinSchedule(now, message.starts_at, message.ends_at)
  );

  await applyTranslations({ localeCode: req.locale, objects: activeMessages, container: req.scope });

  res.status(200).json({
    announcement_messages: activeMessages.map((message) => ({
      ...message,
      link_url: message.link_url && isShopLink(message.link_url) ? message.link_url : null,
    })),
  });
}
