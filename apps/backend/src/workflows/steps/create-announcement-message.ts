import { StepResponse, createStep } from "@medusajs/framework/workflows-sdk";
import { ANNOUNCEMENT_BAR_MODULE } from "../../modules/announcement-bar";
import AnnouncementBarModuleService from "../../modules/announcement-bar/service";

export type CreateAnnouncementMessageStepInput = {
  message: string;
  link_url?: string | null;
  is_active?: boolean;
  starts_at?: Date | null;
  ends_at?: Date | null;
  sort_order?: number;
};

export const createAnnouncementMessageStep = createStep(
  "create-announcement-message",
  async (input: CreateAnnouncementMessageStepInput, { container }) => {
    const announcementBarModuleService: AnnouncementBarModuleService = container.resolve(ANNOUNCEMENT_BAR_MODULE);
    const announcementMessage = await announcementBarModuleService.createAnnouncementMessages(input);

    return new StepResponse(announcementMessage, announcementMessage.id);
  },
  async (announcementMessageId, { container }) => {
    if (!announcementMessageId) {
      return;
    }

    const announcementBarModuleService: AnnouncementBarModuleService = container.resolve(ANNOUNCEMENT_BAR_MODULE);
    await announcementBarModuleService.deleteAnnouncementMessages(announcementMessageId);
  }
);
