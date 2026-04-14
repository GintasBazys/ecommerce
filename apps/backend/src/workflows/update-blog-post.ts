import { WorkflowResponse, createWorkflow } from "@medusajs/framework/workflows-sdk";
import { updateBlogPostStep, UpdateBlogPostStepInput } from "./steps/update-blog-post";

export const updateBlogPostWorkflow = createWorkflow("update-blog-post", function (input: UpdateBlogPostStepInput) {
  const post = updateBlogPostStep(input);
  return new WorkflowResponse({ post });
});
