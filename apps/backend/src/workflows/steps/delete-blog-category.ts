import { StepResponse, createStep } from "@medusajs/framework/workflows-sdk";
import { BLOG_MODULE } from "../../modules/blog";
import BlogModuleService from "../../modules/blog/service";

export type DeleteBlogCategoryStepInput = {
  id: string;
};

export const deleteBlogCategoryStep = createStep(
  "delete-blog-category",
  async (input: DeleteBlogCategoryStepInput, { container }) => {
    const blogModuleService: BlogModuleService = container.resolve(BLOG_MODULE);
    const original = await blogModuleService.retrieveBlogCategory(input.id);
    await blogModuleService.deleteBlogCategories(input.id);
    return new StepResponse({ id: input.id, deleted: true }, original);
  },
  async (original, { container }) => {
    if (!original) {
      return;
    }

    const blogModuleService: BlogModuleService = container.resolve(BLOG_MODULE);
    await blogModuleService.createBlogCategories({
      id: original.id,
      name: original.name,
      slug: original.slug,
      description: original.description,
      is_active: original.is_active,
    });
  }
);
