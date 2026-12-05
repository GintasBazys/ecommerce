import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ANNOUNCEMENT_BAR_MODULE } from "../../../../modules/announcement-bar";
import AnnouncementBarModuleService from "../../../../modules/announcement-bar/service";
import { isWithinSchedule } from "../../../../lib/schedule";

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

  res.status(200).json({
    announcement_messages: activeMessages,
  });
}
