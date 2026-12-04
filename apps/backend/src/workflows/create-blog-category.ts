import { WorkflowResponse, createWorkflow } from "@medusajs/framework/workflows-sdk";
import { createBlogCategoryStep, CreateBlogCategoryStepInput } from "./steps/create-blog-category";

export const createBlogCategoryWorkflow = createWorkflow("create-blog-category", function (input: CreateBlogCategoryStepInput) {
  const category = createBlogCategoryStep(input);
  return new WorkflowResponse({ category });
});
