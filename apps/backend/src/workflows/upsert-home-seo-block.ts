import { WorkflowResponse, createWorkflow } from "@medusajs/framework/workflows-sdk";
import { UpsertHomeSeoBlockStepInput, upsertHomeSeoBlockStep } from "./steps/upsert-home-seo-block";

export const upsertHomeSeoBlockWorkflow = createWorkflow("upsert-home-seo-block", function (input: UpsertHomeSeoBlockStepInput) {
  const homeSeoBlock = upsertHomeSeoBlockStep(input);

  return new WorkflowResponse({ homeSeoBlock });
});
