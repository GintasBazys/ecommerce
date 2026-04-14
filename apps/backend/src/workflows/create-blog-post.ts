import { WorkflowResponse, createWorkflow } from "@medusajs/framework/workflows-sdk";
import { createBlogPostStep, CreateBlogPostStepInput } from "./steps/create-blog-post";

export const createBlogPostWorkflow = createWorkflow("create-blog-post", function (input: CreateBlogPostStepInput) {
  const post = createBlogPostStep(input);
  return new WorkflowResponse({ post });
});
