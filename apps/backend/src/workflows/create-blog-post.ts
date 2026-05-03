import { WorkflowResponse, createWorkflow, transform, when } from "@medusajs/framework/workflows-sdk";
import { deleteFilesWorkflow } from "@medusajs/medusa/core-flows";
import { createBlogPostStep, CreateBlogPostStepInput } from "./steps/create-blog-post";
import { createBlogPostImagesStep } from "./steps/create-blog-post-images";

export const createBlogPostWorkflow = createWorkflow("create-blog-post", function (input: CreateBlogPostStepInput) {
  const post = createBlogPostStep(input);

  const images = transform({ input, post }, (data) => {
    return (data.input.images || []).map((image) => ({
      post_id: data.post.id,
      file_id: image.file_id,
      url: image.url,
    }));
  });

  when({ images }, (data) => data.images.length > 0).then(() => {
    createBlogPostImagesStep(images);
  });

  const deletedInlineImageFileIds = transform({ input }, (data) => data.input.deleted_inline_image_file_ids || []);

  when({ deletedInlineImageFileIds }, (data) => data.deletedInlineImageFileIds.length > 0).then(() => {
    deleteFilesWorkflow.runAsStep({
      input: {
        ids: deletedInlineImageFileIds,
      },
    });
  });

  return new WorkflowResponse({ post });
});
