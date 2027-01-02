import { StepResponse, createStep } from "@medusajs/framework/workflows-sdk";
import { BLOG_MODULE } from "../../modules/blog";
import BlogModuleService from "../../modules/blog/service";
import { assertOwnHandlesFree } from "../../lib/localized-handles";

export type CreateBlogCategoryStepInput = {
  name: string;
  slug: string;
  description?: string | null;
  is_active?: boolean;
  sort_order?: number;
};

export const createBlogCategoryStep = createStep(
  "create-blog-category",
  async (input: CreateBlogCategoryStepInput, { container }) => {
    await assertOwnHandlesFree(container, "blog_category", [{ handle: input.slug }]);

    const blogModuleService: BlogModuleService = container.resolve(BLOG_MODULE);
    const category = await blogModuleService.createBlogCategories(input);
    return new StepResponse(category, category.id);
  },
  async (categoryId, { container }) => {
    if (!categoryId) {
      return;
    }

    const blogModuleService: BlogModuleService = container.resolve(BLOG_MODULE);
    await blogModuleService.deleteBlogCategories(categoryId);
  }
);
