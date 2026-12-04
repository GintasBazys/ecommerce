import { StepResponse, createStep } from "@medusajs/framework/workflows-sdk";
import { BLOG_MODULE } from "../../modules/blog";
import BlogModuleService from "../../modules/blog/service";

export type BlogPostImageInput = {
  post_id: string;
  file_id: string;
  url: string;
};

export const createBlogPostImagesStep = createStep(
  "create-blog-post-images",
  async (input: BlogPostImageInput[], { container }) => {
    const blogModuleService: BlogModuleService = container.resolve(BLOG_MODULE);

    if (!input.length) {
      return new StepResponse([], []);
    }

    const images = await blogModuleService.createBlogPostImages(input);
    return new StepResponse(images, images.map((image) => image.id));
  },
  async (imageIds, { container }) => {
    if (!imageIds?.length) {
      return;
    }

    const blogModuleService: BlogModuleService = container.resolve(BLOG_MODULE);
    await blogModuleService.deleteBlogPostImages(imageIds);
  }
);
