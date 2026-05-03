import { WorkflowResponse, createWorkflow, transform, when } from "@medusajs/framework/workflows-sdk";
import { deleteFilesWorkflow, useQueryGraphStep } from "@medusajs/medusa/core-flows";
import { createBlogPostImagesStep } from "./steps/create-blog-post-images";
import { deleteBlogPostImagesStep } from "./steps/delete-blog-post-images";
import { updateBlogPostStep, UpdateBlogPostStepInput } from "./steps/update-blog-post";

type UpdateBlogPostWorkflowInput = UpdateBlogPostStepInput & {
  thumbnail_file_id_provided?: boolean;
  images_provided?: boolean;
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
  }).config({ name: "query-blog-post-for-update" });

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

  const { data: existingImages } = useQueryGraphStep({
    entity: "blog_post_image",
    fields: ["id", "post_id", "file_id", "url"],
    filters: {
      post_id: input.id,
    },
  }).config({ name: "query-blog-post-images-for-update" });

  const removedImages = transform({ input, existingImages }, (data) => {
    if (!data.input.images_provided) {
      return [];
    }

    const nextFileIds = new Set((data.input.images || []).map((image) => image.file_id));
    return data.existingImages.filter((image) => !nextFileIds.has(image.file_id));
  });

  const newImages = transform({ input, existingImages }, (data) => {
    if (!data.input.images_provided) {
      return [];
    }

    const existingFileIds = new Set(data.existingImages.map((image) => image.file_id));
    return (data.input.images || [])
      .filter((image) => !existingFileIds.has(image.file_id))
      .map((image) => ({
        post_id: data.input.id,
        file_id: image.file_id,
        url: image.url,
      }));
  });

  const stepInput = transform({ input }, (data) => {
    const { thumbnail_file_id_provided: _thumbnailFileIdProvided, images_provided: _imagesProvided, ...rest } = data.input;
    return rest;
  });

  const post = updateBlogPostStep(stepInput);

  when({ shouldDeletePreviousThumbnail }, (data) => data.shouldDeletePreviousThumbnail).then(() => {
    const fileIds = transform({ previousThumbnailFileId }, (data) => [data.previousThumbnailFileId as string]);

    deleteFilesWorkflow.runAsStep({
      input: {
        ids: fileIds,
      },
    }).config({ name: "delete-previous-thumbnail-file" });
  });

  when({ removedImages }, (data) => data.removedImages.length > 0).then(() => {
    const fileIds = transform({ removedImages }, (data) => data.removedImages.map((image) => image.file_id));
    const imageIds = transform({ removedImages }, (data) => data.removedImages.map((image) => image.id));

    deleteBlogPostImagesStep({ ids: imageIds });

    deleteFilesWorkflow.runAsStep({
      input: {
        ids: fileIds,
      },
    }).config({ name: "delete-removed-inline-image-files" });
  });

  when({ newImages }, (data) => data.newImages.length > 0).then(() => {
    createBlogPostImagesStep(newImages);
  });

  const deletedInlineImageFileIds = transform({ input }, (data) => data.input.deleted_inline_image_file_ids || []);

  when({ deletedInlineImageFileIds }, (data) => data.deletedInlineImageFileIds.length > 0).then(() => {
    deleteFilesWorkflow.runAsStep({
      input: {
        ids: deletedInlineImageFileIds,
      },
    }).config({ name: "delete-unsaved-inline-image-files" });
  });

  return new WorkflowResponse({ post });
});
