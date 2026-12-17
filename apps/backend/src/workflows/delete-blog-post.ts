import { WorkflowResponse, createWorkflow, transform, when } from "@medusajs/framework/workflows-sdk";
import { deleteFilesWorkflow, useQueryGraphStep } from "@medusajs/medusa/core-flows";
import { deleteBlogPostImagesStep } from "./steps/delete-blog-post-images";
import { deleteLocalizedHandlesStep } from "./steps/delete-localized-handles";
import { deleteBlogPostStep, DeleteBlogPostStepInput } from "./steps/delete-blog-post";

export const deleteBlogPostWorkflow = createWorkflow("delete-blog-post", function (input: DeleteBlogPostStepInput) {
  const { data: posts } = useQueryGraphStep({
    entity: "blog_post",
    fields: ["id", "thumbnail_file_id"],
    filters: {
      id: input.id,
    },
    options: {
      throwIfKeyNotFound: true,
    },
  }).config({ name: "query-blog-post-for-delete" });

  const thumbnailFileId = transform({ posts }, (data) => {
    return data.posts[0]?.thumbnail_file_id || null;
  });

  const { data: images } = useQueryGraphStep({
    entity: "blog_post_image",
    fields: ["id", "file_id"],
    filters: {
      post_id: input.id,
    },
  }).config({ name: "query-blog-post-images-for-delete" });

  const fileIds = transform({ thumbnailFileId, images }, (data) => {
    return [data.thumbnailFileId, ...data.images.map((image) => image.file_id)].filter(Boolean) as string[];
  });

  const imageIds = transform({ images }, (data) => data.images.map((image) => image.id));

  when({ fileIds }, (data) => data.fileIds.length > 0).then(() => {
    deleteFilesWorkflow.runAsStep({
      input: {
        ids: fileIds,
      },
    });
  });

  when({ imageIds }, (data) => data.imageIds.length > 0).then(() => {
    deleteBlogPostImagesStep({ ids: imageIds });
  });

  const result = deleteBlogPostStep(input);
  deleteLocalizedHandlesStep({ entity_ids: [input.id] });
  return new WorkflowResponse({ result });
});
