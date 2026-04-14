import { WorkflowResponse, createWorkflow } from "@medusajs/framework/workflows-sdk";
import { updateBlogCategoryStep, UpdateBlogCategoryStepInput } from "./steps/update-blog-category";

export const updateBlogCategoryWorkflow = createWorkflow("update-blog-category", function (input: UpdateBlogCategoryStepInput) {
  const category = updateBlogCategoryStep(input);
  return new WorkflowResponse({ category });
});
