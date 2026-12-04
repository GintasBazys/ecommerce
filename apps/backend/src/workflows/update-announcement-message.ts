import { WorkflowResponse, createWorkflow } from "@medusajs/framework/workflows-sdk";
import {
  UpdateAnnouncementMessageStepInput,
  updateAnnouncementMessageStep,
} from "./steps/update-announcement-message";

export const updateAnnouncementMessageWorkflow = createWorkflow(
  "update-announcement-message",
  function (input: UpdateAnnouncementMessageStepInput) {
    const announcementMessage = updateAnnouncementMessageStep(input);

    return new WorkflowResponse({ announcementMessage });
  }
);
