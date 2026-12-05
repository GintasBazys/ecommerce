import { WorkflowResponse, createWorkflow, transform, when } from "@medusajs/framework/workflows-sdk";
import { deleteFilesWorkflow } from "@medusajs/medusa/core-flows";
import { DeleteHomeBannerStepInput, deleteHomeBannerStep } from "./steps/delete-home-banner";

export const deleteHomeBannerWorkflow = createWorkflow("delete-home-banner", function (input: DeleteHomeBannerStepInput) {
  const result = deleteHomeBannerStep(input);
  const fileIds = transform({ result }, (data) => data.result.fileIds);

  when({ fileIds }, (data) => data.fileIds.length > 0).then(() => {
    deleteFilesWorkflow.runAsStep({ input: { ids: fileIds } });
  });

  const response = transform({ result }, (data) => ({ id: data.result.id, deleted: data.result.deleted }));

  return new WorkflowResponse(response);
});
