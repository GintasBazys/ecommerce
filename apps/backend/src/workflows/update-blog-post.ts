import { WorkflowResponse, createWorkflow, transform, when } from "@medusajs/framework/workflows-sdk";
import { deleteFilesWorkflow, useQueryGraphStep } from "@medusajs/medusa/core-flows";
import { updateBlogPostStep, UpdateBlogPostStepInput } from "./steps/update-blog-post";

type UpdateBlogPostWorkflowInput = UpdateBlogPostStepInput & {
  thumbnail_file_id_provided?: boolean;
};

export const updateBlogPostWorkflow = createWorkflow("update-blog-post", function (input: UpdateBlogPostWorkflowInput) {
  const { data: posts } = useQueryGraphStep({
    entity: "blog_post",
    fields: ["id", "thumbnail_file_id"],
    filters: {
      id: input.id,
    },
    options: {
      throwIfKeyNotFound: true,
    },
  });

  const previousThumbnailFileId = transform({ posts }, (data) => {
    return data.posts[0]?.thumbnail_file_id || null;
  });

  const shouldDeletePreviousThumbnail = transform({ input, previousThumbnailFileId }, (data) => {
    const hasThumbnailFileIdInInput = Boolean(data.input.thumbnail_file_id_provided);

    if (!hasThumbnailFileIdInInput) {
      return false;
    }

    const nextThumbnailFileId = data.input.thumbnail_file_id || null;

    return Boolean(data.previousThumbnailFileId && data.previousThumbnailFileId !== nextThumbnailFileId);
  });

  when({ shouldDeletePreviousThumbnail }, (data) => data.shouldDeletePreviousThumbnail).then(() => {
    const fileIds = transform({ previousThumbnailFileId }, (data) => [data.previousThumbnailFileId as string]);

    deleteFilesWorkflow.runAsStep({
      input: {
        ids: fileIds,
      },
    });
  });

  const stepInput = transform({ input }, (data) => {
    const { thumbnail_file_id_provided: _thumbnailFileIdProvided, ...rest } = data.input;
    return rest;
  });

  const post = updateBlogPostStep(stepInput);
  return new WorkflowResponse({ post });
});
