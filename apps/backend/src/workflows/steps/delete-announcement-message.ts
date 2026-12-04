import { StepResponse, createStep } from "@medusajs/framework/workflows-sdk";
import { ANNOUNCEMENT_BAR_MODULE } from "../../modules/announcement-bar";
import AnnouncementBarModuleService from "../../modules/announcement-bar/service";

export type DeleteAnnouncementMessageStepInput = {
  id: string;
};

export const deleteAnnouncementMessageStep = createStep(
  "delete-announcement-message",
  async (input: DeleteAnnouncementMessageStepInput, { container }) => {
    const announcementBarModuleService: AnnouncementBarModuleService = container.resolve(ANNOUNCEMENT_BAR_MODULE);
    const original = await announcementBarModuleService.retrieveAnnouncementMessage(input.id);
    await announcementBarModuleService.deleteAnnouncementMessages(input.id);

    return new StepResponse({ id: input.id, deleted: true }, original);
  },
  async (original, { container }) => {
    if (!original) {
      return;
    }

    const announcementBarModuleService: AnnouncementBarModuleService = container.resolve(ANNOUNCEMENT_BAR_MODULE);
    await announcementBarModuleService.createAnnouncementMessages({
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
