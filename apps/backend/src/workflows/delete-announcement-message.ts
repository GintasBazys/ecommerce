import { WorkflowResponse, createWorkflow } from "@medusajs/framework/workflows-sdk";
import {
  DeleteAnnouncementMessageStepInput,
  deleteAnnouncementMessageStep,
} from "./steps/delete-announcement-message";

export const deleteAnnouncementMessageWorkflow = createWorkflow(
  "delete-announcement-message",
  function (input: DeleteAnnouncementMessageStepInput) {
    const result = deleteAnnouncementMessageStep(input);

    return new WorkflowResponse(result);
  }
);
