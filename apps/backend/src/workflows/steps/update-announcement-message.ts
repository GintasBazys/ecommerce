import { StepResponse, createStep } from "@medusajs/framework/workflows-sdk";
import { ANNOUNCEMENT_BAR_MODULE } from "../../modules/announcement-bar";
import AnnouncementBarModuleService from "../../modules/announcement-bar/service";

export type UpdateAnnouncementMessageStepInput = {
  id: string;
  message?: string;
  link_url?: string | null;
  is_active?: boolean;
  starts_at?: Date | null;
  ends_at?: Date | null;
  sort_order?: number;
};

export const updateAnnouncementMessageStep = createStep(
  "update-announcement-message",
  async (input: UpdateAnnouncementMessageStepInput, { container }) => {
    const announcementBarModuleService: AnnouncementBarModuleService = container.resolve(ANNOUNCEMENT_BAR_MODULE);
    const original = await announcementBarModuleService.retrieveAnnouncementMessage(input.id);
    const announcementMessage = await announcementBarModuleService.updateAnnouncementMessages(input);

    return new StepResponse(announcementMessage, original);
  },
  async (original, { container }) => {
    if (!original) {
      return;
    }

    const announcementBarModuleService: AnnouncementBarModuleService = container.resolve(ANNOUNCEMENT_BAR_MODULE);
    await announcementBarModuleService.updateAnnouncementMessages({
      id: original.id,
      message: original.message,
      link_url: original.link_url,
      is_active: original.is_active,
      starts_at: original.starts_at,
      ends_at: original.ends_at,
      sort_order: original.sort_order,
    });
  }
);
