import { WorkflowResponse, createWorkflow } from "@medusajs/framework/workflows-sdk";
import { CreateHomeBannerStepInput, createHomeBannerStep } from "./steps/create-home-banner";

export const createHomeBannerWorkflow = createWorkflow("create-home-banner", function (input: CreateHomeBannerStepInput) {
  const homeBanner = createHomeBannerStep(input);

  return new WorkflowResponse({ homeBanner });
});
