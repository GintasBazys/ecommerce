import { WorkflowResponse, createWorkflow } from "@medusajs/framework/workflows-sdk";
import { deleteBlogCategoryStep, DeleteBlogCategoryStepInput } from "./steps/delete-blog-category";

export const deleteBlogCategoryWorkflow = createWorkflow("delete-blog-category", function (input: DeleteBlogCategoryStepInput) {
  const result = deleteBlogCategoryStep(input);
  return new WorkflowResponse({ result });
});
