import { WorkflowResponse, createWorkflow } from "@medusajs/framework/workflows-sdk";
import { DeleteLocalizedHandlesStepInput, deleteLocalizedHandlesStep } from "./steps/delete-localized-handles";

export const deleteLocalizedHandlesWorkflow = createWorkflow(
  "delete-localized-handles",
  function (input: DeleteLocalizedHandlesStepInput) {
    const deleted = deleteLocalizedHandlesStep(input);

    return new WorkflowResponse(deleted);
  }
);
