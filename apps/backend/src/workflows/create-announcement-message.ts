import { WorkflowResponse, createWorkflow } from "@medusajs/framework/workflows-sdk";
import {
  CreateAnnouncementMessageStepInput,
  createAnnouncementMessageStep,
} from "./steps/create-announcement-message";

export const createAnnouncementMessageWorkflow = createWorkflow(
  "create-announcement-message",
  function (input: CreateAnnouncementMessageStepInput) {
    const announcementMessage = createAnnouncementMessageStep(input);

    return new WorkflowResponse({ announcementMessage });
  }
);
