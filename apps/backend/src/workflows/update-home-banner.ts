import { WorkflowResponse, createWorkflow, transform, when } from "@medusajs/framework/workflows-sdk";
import { deleteFilesWorkflow } from "@medusajs/medusa/core-flows";
import { UpdateHomeBannerStepInput, updateHomeBannerStep } from "./steps/update-home-banner";

export const updateHomeBannerWorkflow = createWorkflow("update-home-banner", function (input: UpdateHomeBannerStepInput) {
  const result = updateHomeBannerStep(input);
  const replacedFileIds = transform({ result }, (data) => data.result.replacedFileIds);

  // Remove images from storage only after the banner points at the new ones.
  when({ replacedFileIds }, (data) => data.replacedFileIds.length > 0).then(() => {
    deleteFilesWorkflow.runAsStep({ input: { ids: replacedFileIds } });
  });

  const homeBanner = transform({ result }, (data) => data.result.homeBanner);

  return new WorkflowResponse({ homeBanner });
});
