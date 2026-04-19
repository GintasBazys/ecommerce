import { WorkflowResponse, createWorkflow, transform, when } from "@medusajs/framework/workflows-sdk";
import { deleteFilesWorkflow, useQueryGraphStep } from "@medusajs/medusa/core-flows";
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
  });

  const thumbnailFileId = transform({ posts }, (data) => {
    return data.posts[0]?.thumbnail_file_id || null;
  });

  when({ thumbnailFileId }, (data) => Boolean(data.thumbnailFileId)).then(() => {
    const fileIds = transform({ thumbnailFileId }, (data) => [data.thumbnailFileId as string]);

    deleteFilesWorkflow.runAsStep({
      input: {
        ids: fileIds,
      },
    });
  });

  const result = deleteBlogPostStep(input);
  return new WorkflowResponse({ result });
});
