import { WorkflowResponse, createWorkflow } from "@medusajs/framework/workflows-sdk";
import { deleteLocalizedHandlesStep } from "./steps/delete-localized-handles";
import { deleteBlogCategoryStep, DeleteBlogCategoryStepInput } from "./steps/delete-blog-category";

export const deleteBlogCategoryWorkflow = createWorkflow("delete-blog-category", function (input: DeleteBlogCategoryStepInput) {
  const result = deleteBlogCategoryStep(input);
  deleteLocalizedHandlesStep({ entity_ids: [input.id] });
  return new WorkflowResponse({ result });
});
