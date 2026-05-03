import { StepResponse, createStep } from "@medusajs/framework/workflows-sdk";
import { BLOG_MODULE } from "../../modules/blog";
import BlogModuleService from "../../modules/blog/service";

export type DeleteBlogPostImagesStepInput = {
  ids: string[];
};

export const deleteBlogPostImagesStep = createStep(
  "delete-blog-post-images",
  async (input: DeleteBlogPostImagesStepInput, { container }) => {
    const blogModuleService: BlogModuleService = container.resolve(BLOG_MODULE);

    if (!input.ids.length) {
      return new StepResponse({ ids: [] }, []);
    }

    const original = await blogModuleService.listBlogPostImages({ id: input.ids });
    await blogModuleService.deleteBlogPostImages(input.ids);

    return new StepResponse({ ids: input.ids }, original);
  },
  async (original, { container }) => {
    if (!original?.length) {
      return;
    }

    const blogModuleService: BlogModuleService = container.resolve(BLOG_MODULE);
    await blogModuleService.createBlogPostImages(
      original.map((image) => ({
        id: image.id,
        post_id: image.post_id,
        file_id: image.file_id,
        url: image.url,
      }))
    );
  }
);
