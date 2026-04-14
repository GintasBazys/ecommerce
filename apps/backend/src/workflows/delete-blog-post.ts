import { WorkflowResponse, createWorkflow } from "@medusajs/framework/workflows-sdk";
import { deleteBlogPostStep, DeleteBlogPostStepInput } from "./steps/delete-blog-post";

export const deleteBlogPostWorkflow = createWorkflow("delete-blog-post", function (input: DeleteBlogPostStepInput) {
  const result = deleteBlogPostStep(input);
  return new WorkflowResponse({ result });
});
